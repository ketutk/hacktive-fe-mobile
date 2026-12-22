import { useCallback, useEffect, useReducer, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { ApiError } from '../../../api/errors';
import type { BiometricAuthPayload } from '../../../api/biometrics.api';
import { BiometricError, biometricGate } from '../../../services/biometric-gate';
import { useAuthStore } from '../../../stores/auth.store';
import { fontFamily, motion, palette, radius } from '../../../theme';
import { BottomSheet } from '../Overlays';
import { Button } from '../../atoms/Button';
import { Banner } from '../../molecules/Banner';
import { Icon } from '../../atoms/Icon';
import { PinPad } from '../../molecules/PinPad';
import { Text } from '../../atoms/Text';
import { KeyValueRow } from '../../molecules/KeyValueRow';
import { initialSheetState, MAX_ATTEMPTS, sheetReducer } from './ConfirmMandateSheet.state';

export interface MandateSummary {
  billerName: string;
  customerRef: string;
  accountLabel: string;
  /** "25 · Rp54.990" */
  dueAndAmount: string;
  reminder: string;
}

export type VerifyMethod = 'BIOMETRIC' | 'PIN';

/**
 * M-07 Konfirmasi & Biometrik (Figma 2-880) + M-15 gagal (16-7591) + fallback PIN (M15-2).
 * Sheet melakukan verifikasi lalu memanggil `submit` (POST /subscriptions oleh layar induk). Error submit selain
 * tanda tangan tidak sah ditutup lewat `onFatal` supaya layar induk menampilkan M-17/M-18.
 * State fase/percobaan/PIN dikelola satu reducer Immer (`ConfirmMandateSheet.state.ts`); `busy` tetap ref
 * karena hanya penjaga re-entrancy, bukan state tampilan.
 */
export function ConfirmMandateSheet({
  visible,
  summary,
  submit,
  onDone,
  onClose,
  onFatal,
}: {
  visible: boolean;
  summary: MandateSummary;
  submit: (auth: BiometricAuthPayload, method: VerifyMethod) => Promise<void>;
  onDone: () => void;
  onClose: () => void;
  onFatal: (e: unknown) => void;
}) {
  const user = useAuthStore((s) => s.user);
  const label = biometricGate.label();
  /** Label di awal kalimat ("Sidik jari …"); `label()` Android huruf kecil untuk dipakai di tengah kalimat. */
  const Label = biometricGate.title();
  const [{ phase, attempts, unavailable, failMsg, pinError, pinKey }, dispatch] = useReducer(sheetReducer, initialSheetState);
  const busy = useRef(false);

  useEffect(() => {
    if (visible) dispatch({ type: 'open' });
  }, [visible]);

  const registerFailed = useCallback((message: string) => dispatch({ type: 'failed', message }), []);

  const finish = useCallback(
    async (auth: BiometricAuthPayload, method: VerifyMethod) => {
      dispatch({ type: 'submitting' });
      try {
        await submit(auth, method);
      } catch (e) {
        if (e instanceof ApiError && e.code === 'INVALID_BIOMETRIC_SIGNATURE') {
          registerFailed(`${Label} tidak dikenali. Mandat belum dibuat dan tidak ada dana yang terpotong.`);
          return;
        }
        onFatal(e);
        return;
      }
      dispatch({ type: 'success' });
      setTimeout(onDone, motion.success + 500);
    },
    [submit, registerFailed, Label, onFatal, onDone]
  );

  const verify = useCallback(async () => {
    if (!user || busy.current) return;
    busy.current = true;
    dispatch({ type: 'scanning' });
    try {
      if (!(await biometricGate.isDeviceEnrolled(user.userId))) await biometricGate.enrollDevice(user.userId);
      const auth = await biometricGate.signMandate(user.userId);
      await finish(auth, 'BIOMETRIC');
    } catch (e) {
      if (e instanceof BiometricError) {
        if (e.kind === 'cancelled') dispatch({ type: 'back' });
        else if (e.kind === 'unavailable' || e.kind === 'not_enrolled') {
          dispatch({ type: 'unavailable', message: `${Label} belum tersedia di perangkat ini. Aktifkan di Pengaturan perangkat atau pakai PIN wondr.` });
        } else registerFailed(`${Label} tidak dikenali. Coba lagi.`);
      } else onFatal(e);
    } finally {
      busy.current = false;
    }
  }, [user, finish, registerFailed, Label, onFatal]);

  const verifyPin = async (pin: string) => {
    if (pin === '000000') {
      dispatch({ type: 'pinRejected', message: 'PIN salah. Coba lagi.' });
      return;
    }
    dispatch({ type: 'pinAccepted' });
    try {
      await finish(await biometricGate.pinMandatePayload(), 'PIN');
    } catch (e) {
      onFatal(e);
    }
  };

  const openPin = () => dispatch({ type: 'openPin', pinSupported: biometricGate.pinSupported() });
  const back = () => dispatch({ type: 'back' });
  const locked = phase === 'scanning' || phase === 'submitting' || phase === 'success';
  const shown = Math.min(attempts, MAX_ATTEMPTS);

  return (
    <BottomSheet visible={visible} onClose={onClose} dismissable={!locked}>
      {phase === 'confirm' || phase === 'scanning' || phase === 'submitting' || phase === 'success' ? (
        <View>
          <Text variant="h3" style={{ marginBottom: 16 }}>
            Konfirmasi Mandat Autodebet
          </Text>
          <View style={styles.summary}>
            <KeyValueRow label="Layanan" value={summary.billerName} />
            <KeyValueRow label="ID pelanggan" value={summary.customerRef} />
            <KeyValueRow label="Rekening" value={summary.accountLabel} />
            <KeyValueRow label="Tiap tanggal · nominal" value={summary.dueAndAmount} />
            <KeyValueRow label="Pengingat" value={summary.reminder} />
          </View>
          <View style={styles.callout}>
            <Icon name="info" size={20} />
            <Text variant="bodySm" style={{ flex: 1 }}>
              Verifikasi ini <Text variant="bodySm" style={styles.bold}>hanya sekali</Text>. Bulan berikutnya didebet otomatis tanpa scan ulang.
            </Text>
          </View>
          <View style={{ alignItems: 'center', marginVertical: 16, gap: 8 }}>
            <BioOrb state={phase === 'success' ? 'success' : phase === 'scanning' || phase === 'submitting' ? 'scanning' : 'idle'} icon={biometricGate.icon()} />
            <Text variant="caption" color={palette.gray600} accessibilityLiveRegion="polite">
              {phase === 'scanning' ? `Memindai ${label}…` : phase === 'submitting' ? 'Membuat mandat…' : phase === 'success' ? 'Terverifikasi' : 'Menunggu verifikasi'}
            </Text>
          </View>
          <Button label={`Verifikasi dengan ${label}`} icon={biometricGate.icon()} onPress={verify} loading={locked} disabled={locked} size="L" />
          <Pressable accessibilityRole="button" onPress={openPin} disabled={locked} style={styles.pinLink}>
            <Text variant="bodySm" color={palette.gray600}>
              Pakai PIN wondr
            </Text>
          </Pressable>
        </View>
      ) : null}

      {phase === 'failed' ? (
        <View style={{ alignItems: 'center' }}>
          <BioOrb state="failed" icon={biometricGate.icon()} />
          <Text variant="h3" style={{ marginTop: 12, marginBottom: 12 }}>
            Verifikasi gagal
          </Text>
          <View style={{ alignSelf: 'stretch' }}>
            <Banner tone="danger" message={!unavailable && attempts >= MAX_ATTEMPTS ? `${Label} tidak cocok ${MAX_ATTEMPTS} kali berturut-turut. Mandat ${summary.billerName} belum dibuat dan tidak ada dana yang terpotong.` : failMsg} />
          </View>
          {unavailable ? null : (
            <View style={styles.tries}>
              {Array.from({ length: MAX_ATTEMPTS }, (_, i) => (
                <View key={i} style={[styles.tryDot, i < shown && { backgroundColor: palette.dangerStrong }]} />
              ))}
              <Text variant="caption" color={palette.gray600}>
                Percobaan {shown} dari {MAX_ATTEMPTS}
              </Text>
            </View>
          )}
          <View style={{ alignSelf: 'stretch', gap: 12, marginTop: unavailable ? 16 : 0 }}>
            {unavailable ? null : <Button label="Coba Lagi" icon="refresh" size="L" onPress={verify} />}
            {unavailable || attempts >= MAX_ATTEMPTS ? <Button label="Gunakan PIN wondr" icon="key" variant="outline" size="L" onPress={openPin} /> : null}
          </View>
        </View>
      ) : null}

      {phase === 'pin' ? (
        <View style={{ alignItems: 'center' }}>
          <Text variant="h3" style={{ marginBottom: 4 }}>
            Masukkan PIN wondr
          </Text>
          <Text variant="bodySm" color={palette.gray600} align="center" style={{ marginBottom: 20 }}>
            6 digit PIN untuk mengonfirmasi autodebet {summary.billerName}.
          </Text>
          <PinPad onComplete={verifyPin} error={pinError} resetKey={pinKey} />
          <Text variant="caption" color={palette.gray600} align="center" style={{ marginTop: 12 }}>
            Mode demo: PIN apa pun diterima, kecuali 000000.
          </Text>
          <Button label={`Kembali ke ${label}`} variant="textLink" onPress={back} style={{ marginTop: 8 }} />
        </View>
      ) : null}

      {phase === 'pinInfo' ? (
        <View style={{ gap: 16 }}>
          <Text variant="h3">Wajib verifikasi biometrik</Text>
          <Banner tone="info" message={`Aktivasi autodebet wajib diverifikasi dengan ${label}. PIN belum bisa dipakai untuk membuat mandat baru.`} />
          <Button label={`Kembali ke verifikasi ${label}`} size="L" onPress={back} />
        </View>
      ) : null}
    </BottomSheet>
  );
}

/** Lingkaran biometrik besar: menunggu / memindai (berdenyut) / sukses / gagal. */
function BioOrb({ state, icon }: { state: 'idle' | 'scanning' | 'success' | 'failed'; icon: 'faceId' | 'fingerprint' }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (state !== 'scanning') {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: motion.biometricScan / 2, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: motion.biometricScan / 2, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [state, pulse]);

  const outer = state === 'failed' ? palette.dangerBg : state === 'success' ? palette.successBg : palette.teal100;
  const inner = state === 'failed' ? palette.dangerSoft : state === 'success' ? palette.successSoft : palette.teal200;
  return (
    <Animated.View style={[styles.orbOuter, { backgroundColor: outer, transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }] }]}>
      <View style={[styles.orbInner, { backgroundColor: inner }]}>
        <Icon name={state === 'success' ? 'checkCircle' : icon} size={40} color={state === 'success' ? palette.success : state === 'failed' ? palette.dangerStrong : palette.gray900} />
      </View>
      {state === 'failed' ? (
        <View style={styles.badge}>
          <Icon name="close" size={14} color={palette.white} strokeWidth={3} />
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  summary: { backgroundColor: palette.gray25, borderRadius: radius.alert, padding: 16, gap: 10 },
  bold: { fontFamily: fontFamily.bold },
  callout: { marginTop: 12, backgroundColor: palette.lime100, borderRadius: radius.alert, padding: 14, flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  pinLink: { alignSelf: 'center', paddingVertical: 12, minHeight: 44, justifyContent: 'center' },
  orbOuter: { width: 104, height: 104, borderRadius: 52, alignItems: 'center', justifyContent: 'center' },
  orbInner: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', right: 2, bottom: 2, width: 28, height: 28, borderRadius: 14, backgroundColor: palette.dangerStrong, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: palette.white },
  tries: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 14 },
  tryDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: palette.gray200 },
});
