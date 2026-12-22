import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../atoms/Button';
import { TextInput } from '../../molecules/TextInput';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface LoginFormProps {
  /** Kirim kredensial; layar yang memanggil API dan memetakan error. */
  onSubmit: (email: string, password: string) => void;
  busy: boolean;
  /** Error kredensial (INVALID_CREDENTIALS) ditampilkan di bawah password. */
  passwordError?: string;
  /** Dipanggil saat isian berubah, agar layar bisa menghapus error lama. */
  onEdit?: () => void;
  onForgotPassword: () => void;
  onBack: () => void;
}

/**
 * Organism · formulir email + password (M01-4). State isian & validasi format email bersifat lokal;
 * tidak ada panggilan API di sini. Return di kolom password langsung mengirim bila isian valid.
 */
export function LoginForm({ onSubmit, busy, passwordError, onEdit, onForgotPassword, onBack }: LoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);

  const emailValid = EMAIL_RE.test(email.trim());
  const emailError = emailTouched && email.length > 0 && !emailValid ? 'Format email belum benar' : undefined;
  const submit = () => onSubmit(email, password);

  return (
    <>
      <TextInput
        label="Email"
        value={email}
        onChangeText={(t) => {
          setEmail(t);
          onEdit?.();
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
      <View style={styles.password}>
        <TextInput
          label="Password"
          value={password}
          onChangeText={(t) => {
            setPassword(t);
            onEdit?.();
          }}
          secure
          autoComplete="password"
          placeholder="Masukkan password"
          error={passwordError}
          onSubmitEditing={() => emailValid && password && submit()}
          testID="login-password"
        />
        <View style={styles.forgot}>
          <Button label="Lupa password?" variant="textLink" size="S" fullWidth={false} onPress={onForgotPassword} />
        </View>
      </View>

      <Button label="Masuk" onPress={submit} loading={busy} disabled={!emailValid || !password} testID="login-submit" />
      <Button label="Kembali" variant="textLink" onPress={onBack} />
    </>
  );
}

const styles = StyleSheet.create({
  password: { gap: 4 },
  forgot: { alignItems: 'flex-end' },
});
