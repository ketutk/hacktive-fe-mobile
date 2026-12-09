import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../src/context/AuthContext';
import { useDevMenu } from '../../src/dev/DevMenu';
import { biometricGate } from '../../src/services/biometric-gate';
import { SCREEN_PADDING, motion, palette } from '../../src/theme';
import { BiometricPrompt, BottomSheet, Button, DateChip, IconButton, Text, Tile, WondrLogo, useToast, type BiometricPromptState } from '../../src/ui';
import { errorMessage } from '../../src/utils/errors';
import { getNow } from '../../src/utils/clock';
import { MONTHS_ID_SHORT, daysInMonth, toWib } from '../../src/utils/date';

const APP_VERSION = '1.6.1';
const QUICK_ACTIONS = [
  { icon: 'wallet', label: 'E-Wallet', color: palette.teal500 },
  { icon: 'scan', label: 'QRIS', color: palette.yellow400 },
  { icon: 'tapcash', label: 'TapCash', color: palette.orange400 },
  { icon: 'phone', label: 'Mobile Tunai', color: palette.teal500 },
] as const;

function periodLabel(): string {
  const { year, month } = toWib(getNow());
  const m = MONTHS_ID_SHORT[month - 1];
  return `1 ${m} – ${daysInMonth(year, month)} ${m}`;
}

/** M-01 Login wondr · Figma 16-5595 (M01-1, M01-2, M01-3, M01-7). */
export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const devMenu = useDevMenu();
  const { isLocked, unlockWithBiometrics, unlockFallbackToPassword } = useAuth();
  const [prompt, setPrompt] = useState<BiometricPromptState>('idle');
  const [failSheet, setFailSheet] = useState(false);
  /** T-3: unlock gagal karena biometrik belum tersedia/terdaftar di perangkat, bukan karena tidak dikenali. */
  const [bioUnavailable, setBioUnavailable] = useState(false);
  const bioLabel = biometricGate.label();

  async function onLogin() {
    if (!isLocked) {
      router.push('/(auth)/login-form');
      return;
    }
    const simulated = biometricGate.unlockSimulated();
    if (simulated) setPrompt('scanning');
    let ok: boolean;
    try {
      ok = await unlockWithBiometrics();
    } catch (e) {
      setPrompt('idle');
      toast.show(errorMessage(e), 'error');
      return;
    }
    if (ok) {
      setPrompt('idle');
      return;
    }
    if (simulated) {
      setPrompt('failed');
      await new Promise((r) => setTimeout(r, motion.biometricScan));
      setPrompt('idle');
    }
    setBioUnavailable(!(await biometricGate.canUnlock()));
    setFailSheet(true);
  }

  async function useEmail() {
    setFailSheet(false);
    await unlockFallbackToPassword();
    router.push('/(auth)/login-form');
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.blob, styles.blobLime]} pointerEvents="none" />
      <View style={[styles.blob, styles.blobPink]} pointerEvents="none" />

      <View style={[styles.hero, { paddingTop: insets.top + 40 }]}>
        <View style={styles.heroCircle} pointerEvents="none" />
        <DateChip label={periodLabel()} />
        <Text variant="h1" style={styles.title}>
          {'Semua Tagihan\nRutin, Satu Kendali'}
        </Text>
        <Text variant="bodySm" style={{ marginTop: 10 }}>
          Kenalan sama Wondr SubSync
        </Text>
      </View>

      <View style={styles.dots} accessibilityLabel="Banner 1 dari 5">
        {[0, 1, 2, 3, 4].map((i) => (
          <View key={i} style={[styles.dot, i === 0 && styles.dotActive]} />
        ))}
      </View>

      <View style={styles.helpRow}>
        <IconButton icon="headset" label="Bantuan" onPress={() => toast.show('Butuh bantuan? Hubungi BNI Call 1500046', 'info')} />
      </View>

      <Pressable
        style={styles.logo}
        onLongPress={devMenu.open}
        delayLongPress={600}
        accessibilityHint="Tekan lama untuk membuka menu dev (mode demo)"
      >
        <WondrLogo size="lg" />
      </Pressable>

      <View style={styles.tiles}>
        {QUICK_ACTIONS.map((a) => (
          <Tile key={a.label} icon={a.icon} label={a.label} color={a.color} size={60} onPress={() => toast.show(`${a.label} tersedia setelah kamu masuk`, 'info')} />
        ))}
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 20 }]}>
        <Button label="Login" icon="faceId" onPress={() => void onLogin()} disabled={prompt !== 'idle'} testID="login-button" />
        <Text variant="caption" color={palette.gray600} align="center" style={{ marginTop: 16 }}>
          {APP_VERSION}
        </Text>
      </View>

      <BiometricPrompt state={prompt} label={bioLabel === 'Face ID' ? 'Face ID' : 'Sidik jari'} />

      <BottomSheet
        visible={failSheet}
        onClose={() => setFailSheet(false)}
        title={`${bioLabel === 'Face ID' ? 'Face ID' : 'Sidik jari'} ${bioUnavailable ? 'belum tersedia' : 'tidak dikenali'}`}
      >
        <Text variant="body" color={palette.gray600}>
          {bioUnavailable
            ? `${bioLabel === 'Face ID' ? 'Face ID' : 'Sidik jari'} belum aktif di perangkat ini. Aktifkan di Pengaturan perangkat, atau masuk dengan email dan password yang terdaftar.`
            : 'Coba pindai lagi, atau masuk dengan email dan password yang terdaftar.'}
        </Text>
        <View style={{ gap: 12, marginTop: 24 }}>
          {bioUnavailable ? null : (
            <Button
              label="Coba lagi"
              icon="faceId"
              onPress={() => {
                setFailSheet(false);
                void onLogin();
              }}
            />
          )}
          <Button label="Masuk dengan email" variant="outline" onPress={() => void useEmail()} />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.white, overflow: 'hidden' },
  hero: {
    backgroundColor: palette.lime100,
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: 56,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: 'hidden',
  },
  heroCircle: { position: 'absolute', width: 300, height: 300, borderRadius: 150, right: -80, top: -30, backgroundColor: palette.lime300 },
  title: { marginTop: 18, fontSize: 24, lineHeight: 31 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 16 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: palette.gray300 },
  dotActive: { backgroundColor: palette.gray900 },
  helpRow: { alignItems: 'flex-end', paddingHorizontal: SCREEN_PADDING, marginTop: 4 },
  logo: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 120 },
  tiles: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: SCREEN_PADDING + 4 },
  bottom: { paddingHorizontal: SCREEN_PADDING, marginTop: 28 },
  blob: { position: 'absolute', borderRadius: 999 },
  blobLime: { width: 220, height: 220, left: -110, bottom: -120, backgroundColor: palette.lime400 },
  blobPink: { width: 200, height: 200, right: -90, bottom: -130, backgroundColor: palette.pink300 },
});
