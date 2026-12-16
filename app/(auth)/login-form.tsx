import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { RAW_BASE_URL, checkBackendHealth } from '../../src/api/client';
import { useAuth } from '../../src/context/AuthContext';
import { isMock } from '../../src/data';
import { biometricGate } from '../../src/services/biometric-gate';
import { palette } from '../../src/theme';
import { AppBar, Banner, Button, Screen, Text, TextInput, useToast } from '../../src/ui';
import { errorCode, errorMessage } from '../../src/utils/errors';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** M-01b Form Login (Design System, keputusan Q1: email/password sekali) · M01-4. */
export default function LoginFormScreen() {
  const router = useRouter();
  const toast = useToast();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [banner, setBanner] = useState<{ title: string; message: string } | null>(null);

  const emailValid = EMAIL_RE.test(email.trim());
  const emailError = emailTouched && email.length > 0 && !emailValid ? 'Format email belum benar' : undefined;

  async function submit() {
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
    <Screen>
      <AppBar back title="Masuk" />
      <View style={{ gap: 20, paddingTop: 8 }}>
        <View style={{ gap: 8 }}>
          <Text variant="h1">Masuk ke wondr</Text>
          <Text variant="body" color={palette.gray600}>
            Cukup sekali dengan email terdaftar. Berikutnya kamu bisa masuk pakai {biometricGate.label()}.
          </Text>
        </View>

        {banner ? <Banner tone="danger" title={banner.title} message={banner.message} /> : null}

        <TextInput
          label="Email"
          value={email}
          onChangeText={(t) => {
            setEmail(t);
            setFieldError(undefined);
          }}
          onBlur={() => setEmailTouched(true)}
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          autoComplete="email"
          textContentType="username"
          keyboardType="email-address"
          placeholder="nama@email.com"
          error={emailError}
          valid={emailTouched && emailValid}
          testID="login-email"
        />
        <View style={{ gap: 4 }}>
          <TextInput
            label="Password"
            value={password}
            onChangeText={(t) => {
              setPassword(t);
              setFieldError(undefined);
            }}
            secure
            autoComplete="password"
            placeholder="Masukkan password"
            error={fieldError}
            onSubmitEditing={() => emailValid && password && void submit()}
            testID="login-password"
          />
          <View style={{ alignItems: 'flex-end' }}>
            <Button label="Lupa password?" variant="textLink" size="S" fullWidth={false} onPress={() => toast.show('Atur ulang password lewat BNI Call 1500046', 'info')} />
          </View>
        </View>

        <Button label="Masuk" onPress={() => void submit()} loading={busy} disabled={!emailValid || !password} testID="login-submit" />
        <Button label="Kembali" variant="textLink" onPress={() => router.back()} />

        {isMock('auth') ? (
          <Banner tone="lime" title="Mode demo" message="Akun: dimas.aditya@gmail.com atau ratna.sari@gmail.com · password Password123!" />
        ) : __DEV__ ? (
          <ServerStatus />
        ) : null}
      </View>
    </Screen>
  );
}

/** I-01: status `GET /health` di build development mode API, supaya salah base URL/BE mati langsung terlihat. */
function ServerStatus() {
  const health = useQuery({ queryKey: ['dev-health'], queryFn: checkBackendHealth, retry: false, refetchInterval: 15_000 });
  if (health.isLoading) return null;
  if (health.isError) {
    return <Banner tone="danger" title="Server tidak terjangkau" message={`${RAW_BASE_URL} · ${errorMessage(health.error)}`} actionLabel="Cek lagi" onAction={() => void health.refetch()} />;
  }
  const ok = health.data?.status === 'ok' && health.data?.database === 'connected';
  return <Banner tone={ok ? 'info' : 'warning'} title={ok ? 'Server terhubung' : 'Server bermasalah'} message={`${RAW_BASE_URL} · database ${health.data?.database ?? '?'}`} />;
}
