import { useState } from 'react';
import { View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { BiometricError, biometricGate } from '../../services/biometric-gate';
import { palette } from '../../theme';
import { BiometricPrompt, BottomSheet, Button, Icon, Text, useToast, type BiometricPromptState } from '../../ui';

/**
 * Tawaran setelah login email pertama (M01-5 lalu M01-6):
 *  1. Aktifkan masuk dengan Face ID/sidik jari (unlock lokal, Q1).
 *  2. Daftarkan kunci biometrik perangkat untuk menandatangani mandat (dipakai di M-07; bisa dilewati).
 */
export function BiometricOnboardingSheet() {
  const { user, needsBiometricOnboarding, setAppLock, completeBiometricOnboarding } = useAuth();
  const toast = useToast();
  const [step, setStep] = useState<'unlock' | 'enroll'>('unlock');
  const [prompt, setPrompt] = useState<BiometricPromptState>('idle');
  const label = biometricGate.label();
  const Label = label === 'Face ID' ? 'Face ID' : 'Sidik jari';

  if (!user || !needsBiometricOnboarding) return null;

  async function finish() {
    await completeBiometricOnboarding();
    setStep('unlock');
  }

  async function enableUnlock(on: boolean) {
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
      <BottomSheet visible={prompt === 'idle'} onClose={() => void finish()} dismissable={false}>
        <View style={{ alignItems: 'center', gap: 12 }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: palette.teal100, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={step === 'unlock' ? (label === 'Face ID' ? 'faceId' : 'fingerprint') : 'shieldCheck'} size={36} color={palette.teal700} />
          </View>
          <Text variant="h3" align="center">
            {step === 'unlock' ? `Masuk lebih cepat dengan ${Label}?` : `Daftarkan ${Label} untuk autodebet`}
          </Text>
          <Text variant="body" color={palette.gray600} align="center">
            {step === 'unlock'
              ? `Lain kali cukup tekan Login dan pindai ${label}. Email dan password tidak perlu diketik lagi.`
              : `Perangkat ini akan menyimpan kunci aman untuk menyetujui autodebet sekali di awal. Bisa juga didaftarkan nanti saat aktivasi.`}
          </Text>
        </View>
        <View style={{ gap: 12, marginTop: 24 }}>
          {step === 'unlock' ? (
            <>
              <Button label={`Aktifkan ${Label}`} onPress={() => void enableUnlock(true)} />
              <Button label="Nanti saja" variant="outline" onPress={() => void enableUnlock(false)} />
            </>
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
