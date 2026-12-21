import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useAuthStore } from '../../src/stores/auth.store';
import { useDevMenu } from '../../src/dev/DevMenu';
import { useRemoteContent } from '../../src/hooks/useRemoteContent';
import { biometricGate } from '../../src/services/biometric-gate';
import { SCREEN_PADDING, motion, palette, space } from '../../src/theme';
import { BiometricPrompt, Button, IconButton, Text, Tile, WondrLogo, useToast, type BiometricPromptState } from '../../src/ui';
import { StickyActionBar } from '../../src/ui/molecules/StickyActionBar';
import { BiometricFailSheet } from '../../src/ui/organisms/auth/BiometricFailSheet';
import { LoginPromoCarousel } from '../../src/ui/organisms/auth/LoginPromoCarousel';
import { ScreenTemplate } from '../../src/ui/templates';
import { errorMessage } from '../../src/utils/errors';
import { getNow } from '../../src/utils/clock';
import { MONTHS_ID_SHORT, daysInMonth, toWib } from '../../src/utils/date';

const APP_VERSION = '1.6.1';
/** Di bawah tinggi ini (mis. Android 360×640 dp) logo diperkecil supaya label ikon cepat tidak tertutup tombol Login. */
const COMPACT_HEIGHT = 720;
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

/**
 * M-01 Login wondr · Figma 16-5595 (M01-1, M01-2, M01-3, M01-7).
 * Container: alur buka kunci biometrik + fallback email. Kerangka ScreenTemplate statis tanpa tepi atas
 * (hero menerus ke status bar), backdrop blob, dan footer tombol Login.
 */
export default function LoginScreen() {
  const router = useRouter();
  const toast = useToast();
  const devMenu = useDevMenu();
  const isLocked = useAuthStore((s) => s.isLocked);
  const unlockWithBiometrics = useAuthStore((s) => s.unlockWithBiometrics);
  const unlockFallbackToPassword = useAuthStore((s) => s.unlockFallbackToPassword);
  const [prompt, setPrompt] = useState<BiometricPromptState>('idle');
  const [failSheet, setFailSheet] = useState(false);
  /** T-3: unlock gagal karena biometrik belum tersedia/terdaftar di perangkat, bukan karena tidak dikenali. */
  const [bioUnavailable, setBioUnavailable] = useState(false);
  /** Promo dari Firestore bila aktif dan valid; selain itu banner bawaan. Tidak pernah menahan render. */
  const { data: banners } = useRemoteContent('loginBanners');
  const bioTitle = biometricGate.title();
  const compact = useWindowDimensions().height < COMPACT_HEIGHT;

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
    <ScreenTemplate
      mode="static"
      edges={['bottom']}
      background={palette.white}
      backdrop={
        <>
          <View style={[styles.blob, styles.blobLime]} />
          <View style={[styles.blob, styles.blobPink]} />
        </>
      }
      footer={
        <StickyActionBar background="transparent">
          <Button label="Login" icon={biometricGate.icon()} onPress={() => void onLogin()} disabled={prompt !== 'idle'} testID="login-button" />
          <Text variant="caption" color={palette.gray600} align="center" style={styles.version}>
            {APP_VERSION}
          </Text>
        </StickyActionBar>
      }
      footerBackground="transparent"
    >
      <LoginPromoCarousel banners={banners} fallbackPeriodLabel={periodLabel()} />

      <View style={styles.helpRow}>
        <IconButton icon="headset" label="Pusat Bantuan" onPress={() => router.push('/help')} />
      </View>

      <Pressable style={[styles.logo, compact && styles.logoCompact]} onLongPress={devMenu.open} delayLongPress={600} accessibilityHint="Tekan lama untuk membuka menu dev (mode demo)">
        <View style={compact ? styles.logoScale : undefined}>
          <WondrLogo size="lg" />
        </View>
      </Pressable>

      <View style={styles.tiles}>
        {QUICK_ACTIONS.map((a) => (
          <Tile key={a.label} icon={a.icon} label={a.label} color={a.color} size={60} onPress={() => toast.show(`${a.label} tersedia setelah kamu masuk`, 'info')} />
        ))}
      </View>

      <BiometricPrompt state={prompt} label={bioTitle} />

      <BiometricFailSheet
        visible={failSheet}
        onClose={() => setFailSheet(false)}
        methodTitle={bioTitle}
        methodIcon={biometricGate.icon()}
        unavailable={bioUnavailable}
        onRetry={() => {
          setFailSheet(false);
          void onLogin();
        }}
        onUseEmail={() => void useEmail()}
      />
    </ScreenTemplate>
  );
}

const styles = StyleSheet.create({
  helpRow: { alignItems: 'flex-end', paddingHorizontal: SCREEN_PADDING, marginTop: space[1] },
  logo: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 120 },
  logoCompact: { minHeight: 72 },
  logoScale: { transform: [{ scale: 0.65 }] },
  tiles: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: SCREEN_PADDING + 4, marginBottom: space[4] },
  version: { marginTop: space[2], marginBottom: space[2] },
  blob: { position: 'absolute', borderRadius: 999 },
  blobLime: { width: 220, height: 220, left: -110, bottom: -120, backgroundColor: palette.lime400 },
  blobPink: { width: 200, height: 200, right: -90, bottom: -130, backgroundColor: palette.pink300 },
});
