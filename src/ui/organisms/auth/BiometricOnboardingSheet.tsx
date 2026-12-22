import { useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useAuthStore } from '../../../stores/auth.store';
import { BiometricError, biometricGate } from '../../../services/biometric-gate';
import { palette } from '../../../theme';
import { BiometricPrompt, type BiometricPromptState } from '../../molecules/auth/BiometricPrompt';
import { BottomSheet } from '../Overlays';
import { Button } from '../../atoms/Button';
import { Icon } from '../../atoms/Icon';
import { Text } from '../../atoms/Text';
import { useToast } from '../Toast';

/**
 * Tawaran setelah login email pertama (M01-5 lalu M01-6):
 *  1. Aktifkan masuk dengan Face ID/Touch ID/sidik jari (unlock lokal, Q1).
 *  2. Daftarkan kunci biometrik perangkat untuk menandatangani mandat (dipakai di M-07; bisa dilewati).
 * Bila perangkat belum punya biometrik terdaftar, kunci aplikasi tidak dinyalakan (T-7): tampil penjelasan,
 * lalu tawaran ditutup untuk sesi ini saja (tidak ditandai selesai, jadi muncul lagi di login berikutnya).
 * Pendaftaran kunci juga dilewati karena butuh pindaian biometrik.
 */
export function BiometricOnboardingSheet() {
  const { user, needsBiometricOnboarding, setAppLock, completeBiometricOnboarding, dismissBiometricOnboarding } = useAuthStore(
    useShallow((s) => ({
      user: s.user,
      needsBiometricOnboarding: s.needsBiometricOnboarding,
      setAppLock: s.setAppLock,
      completeBiometricOnboarding: s.completeBiometricOnboarding,
      dismissBiometricOnboarding: s.dismissBiometricOnboarding,
    }))
  );
  const toast = useToast();
  const [step, setStep] = useState<'unlock' | 'unavailable' | 'enroll'>('unlock');
  const [prompt, setPrompt] = useState<BiometricPromptState>('idle');
  const label = biometricGate.label();
  const Label = biometricGate.title();

  if (!user || !needsBiometricOnboarding) return null;

  async function finish() {
    await completeBiometricOnboarding();
    setStep('unlock');
  }

  async function enableUnlock(on: boolean) {
    if (on && !(await biometricGate.canUnlock())) {
      await setAppLock(false);
      setStep('unavailable');
      return;
    }
    await setAppLock(on);
    setStep('enroll');
  }

  async function enroll() {
    if (!user) return;
    const simulated = biometricGate.signingSimulated();
    if (simulated) setPrompt('scanning');
    try {
      await biometricGate.enrollDevice(user.userId);
      if (simulated) {
        setPrompt('success');
        await new Promise((r) => setTimeout(r, 600));
      }
      setPrompt('idle');
      toast.show(`${Label} terdaftar untuk verifikasi autodebet`, 'success');
      await finish();
    } catch (e) {
      setPrompt(simulated ? 'failed' : 'idle');
      await new Promise((r) => setTimeout(r, simulated ? 900 : 0));
      setPrompt('idle');
      toast.show(e instanceof BiometricError ? e.message : 'Gagal mendaftarkan biometrik', 'error');
    }
  }

  return (
    <>
      <BottomSheet
        visible={prompt === 'idle'}
        onClose={() => (step === 'unavailable' ? (dismissBiometricOnboarding(), setStep('unlock')) : void finish())}
        dismissable={false}
      >
        <View style={{ alignItems: 'center', gap: 12 }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: palette.teal100, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={step === 'enroll' ? 'shieldCheck' : biometricGate.icon()} size={36} color={palette.teal700} />
          </View>
          <Text variant="h3" align="center">
            {step === 'unlock'
              ? `Masuk lebih cepat dengan ${Label}?`
              : step === 'unavailable'
                ? `${Label} belum tersedia`
                : `Daftarkan ${Label} untuk autodebet`}
          </Text>
          <Text variant="body" color={palette.gray600} align="center">
            {step === 'unlock'
              ? `Lain kali cukup tekan Login dan pindai ${label}. Email dan password tidak perlu diketik lagi.`
              : step === 'unavailable'
                ? `${Label} belum aktif di perangkat ini, jadi untuk sekarang kamu tetap masuk dengan email dan password. Aktifkan ${label} di Pengaturan perangkat; tawaran ini muncul lagi saat kamu masuk berikutnya.`
                : `Perangkat ini akan menyimpan kunci aman untuk menyetujui autodebet sekali di awal. Bisa juga didaftarkan nanti saat aktivasi.`}
          </Text>
        </View>
        <View style={{ gap: 12, marginTop: 24 }}>
          {step === 'unlock' ? (
            <>
              <Button label={`Aktifkan ${Label}`} onPress={() => void enableUnlock(true)} />
              <Button label="Nanti saja" variant="outline" onPress={() => void enableUnlock(false)} />
            </>
          ) : step === 'unavailable' ? (
            <Button
              label="Mengerti"
              onPress={() => {
                dismissBiometricOnboarding();
                setStep('unlock');
              }}
            />
          ) : (
            <>
              <Button label="Daftarkan sekarang" onPress={() => void enroll()} />
              <Button label="Lewati" variant="outline" onPress={() => void finish()} />
            </>
          )}
        </View>
      </BottomSheet>
      <BiometricPrompt state={prompt} label={Label} message={`Mendaftarkan ${label}…`} />
    </>
  );
}
