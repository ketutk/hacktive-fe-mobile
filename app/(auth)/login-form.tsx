import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { RAW_BASE_URL, checkBackendHealth } from '../../src/api/client';
import { useAuthStore } from '../../src/stores/auth.store';
import { isMock } from '../../src/data';
import { biometricGate } from '../../src/services/biometric-gate';
import { palette, space } from '../../src/theme';
import { AppBar, Banner, Text, useToast } from '../../src/ui';
import { LoginForm } from '../../src/ui/organisms/auth/LoginForm';
import { ServerStatusBanner } from '../../src/ui/organisms/auth/ServerStatusBanner';
import { ScreenTemplate } from '../../src/ui/templates';
import { errorCode, errorMessage } from '../../src/utils/errors';

/** I-01: cek `GET /health` hanya di build development mode API. */
const SHOW_SERVER_STATUS = !isMock('auth') && __DEV__;

/**
 * M-01b Form Login (Design System, keputusan Q1: email/password sekali) · M01-4.
 * Container: panggilan login + pemetaan error ke field/banner. Isian & validasi ada di organism `LoginForm`;
 * ScreenTemplate `keyboard` menjaga tombol Masuk tetap terlihat saat keyboard terbuka.
 */
export default function LoginFormScreen() {
  const router = useRouter();
  const toast = useToast();
  const login = useAuthStore((s) => s.login);
  const [busy, setBusy] = useState(false);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [banner, setBanner] = useState<{ title: string; message: string } | null>(null);
  const health = useQuery({ queryKey: ['dev-health'], queryFn: checkBackendHealth, retry: false, refetchInterval: 15_000, enabled: SHOW_SERVER_STATUS });

  async function submit(email: string, password: string) {
    setBusy(true);
    setFieldError(undefined);
    setBanner(null);
    try {
      await login(email, password);
    } catch (e) {
      const code = errorCode(e);
      if (code === 'INVALID_CREDENTIALS') setFieldError(errorMessage(e));
      else if (code === 'ACCOUNT_SUSPENDED') setBanner({ title: 'Akun ditangguhkan', message: errorMessage(e) });
      else setBanner({ title: 'Gagal masuk', message: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenTemplate keyboard background={palette.white} header={<AppBar back title="Masuk" />} gap={20} contentStyle={styles.content}>
      <View style={styles.intro}>
        <Text variant="h1" accessibilityRole="header">
          Masuk ke wondr
        </Text>
        <Text variant="body" color={palette.gray600}>
          Cukup sekali dengan email terdaftar. Berikutnya kamu bisa masuk pakai {biometricGate.label()}.
        </Text>
      </View>

      {banner ? <Banner tone="danger" title={banner.title} message={banner.message} /> : null}

      <LoginForm
        onSubmit={(email, password) => void submit(email, password)}
        busy={busy}
        passwordError={fieldError}
        onEdit={() => setFieldError(undefined)}
        onForgotPassword={() => toast.show('Atur ulang password lewat BNI Call 1500046', 'info')}
        onBack={() => router.back()}
      />

      {isMock('auth') ? (
        <Banner tone="lime" title="Mode demo" message="Akun: dimas.aditya@gmail.com atau ratna.sari@gmail.com · password Password123!" />
      ) : SHOW_SERVER_STATUS ? (
        <ServerStatusBanner health={health} baseUrl={RAW_BASE_URL} />
      ) : null}
    </ScreenTemplate>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: space[2] },
  intro: { gap: space[2] },
});
