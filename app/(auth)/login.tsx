import { Link } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { checkBackendHealth, RAW_BASE_URL } from '../../src/api/client';
import { ApiError } from '../../src/api/errors';
import { Badge, Card, ErrorBanner, FormInput, PrimaryButton } from '../../src/components/ui';
import { useAuth } from '../../src/context/AuthContext';
import { COLORS } from '../../src/theme/colors';

export default function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [health, setHealth] = useState<'checking' | 'ok' | 'down'>('checking');

  const verifyHealth = async () => {
    setHealth('checking');
    try {
      const res = await checkBackendHealth();
      setHealth(res.status === 'ok' ? 'ok' : 'down');
    } catch {
      setHealth('down');
    }
  };

  useEffect(() => {
    void verifyHealth();
  }, []);

  const fieldError = (field: string) =>
    error instanceof ApiError ? error.getFieldError(field) : undefined;

  const handleLogin = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError(new Error('Please enter both email and password.'));
      return;
    }
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const fillSandbox = (sampleEmail: string) => {
    setEmail(sampleEmail);
    setPassword('Password123!');
    setError(null);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={styles.kicker}>wondr by BNI • MVP Lite</Text>
            <Text style={styles.title}>SubSync</Text>
            <Text style={styles.subtitle}>
              Sign in with your customer account to manage funding accounts, biometrics, and
              auto-debit mandates.
            </Text>
          </View>

          <TouchableOpacity onPress={verifyHealth} activeOpacity={0.7} style={styles.healthRow}>
            <Badge
              label={
                health === 'ok'
                  ? `API Online (${RAW_BASE_URL})`
                  : health === 'checking'
                    ? 'Checking backend...'
                    : `API Unreachable (${RAW_BASE_URL})`
              }
              tone={health === 'ok' ? 'success' : health === 'checking' ? 'neutral' : 'danger'}
            />
          </TouchableOpacity>

          <Card>
            <ErrorBanner error={error} />

            <FormInput
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="dimas.aditya@gmail.com"
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              error={fieldError('email')}
            />

            <FormInput
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Minimum 8 characters"
              secureTextEntry
              autoCapitalize="none"
              error={fieldError('password')}
            />

            <PrimaryButton title="Sign In" onPress={handleLogin} loading={submitting} />

            <View style={styles.registerLinkRow}>
              <Text style={styles.muted}>New customer? </Text>
              <Link href="/(auth)/register" asChild>
                <TouchableOpacity>
                  <Text style={styles.link}>Create Customer Account</Text>
                </TouchableOpacity>
              </Link>
            </View>
          </Card>

          <Card style={styles.sandboxCard}>
            <Text style={styles.sandboxTitle}>Sandbox Seeded Logins (Password123!)</Text>
            <Text style={styles.sandboxNote}>
              Seeded users already have funded BNI accounts ready for mandate testing:
            </Text>
            <View style={styles.sandboxBtns}>
              <TouchableOpacity
                style={styles.chipBtn}
                onPress={() => fillSandbox('dimas.aditya@gmail.com')}
              >
                <Text style={styles.chipText}>Fill Dimas Aditya</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.chipBtn}
                onPress={() => fillSandbox('ratna.sari@gmail.com')}
              >
                <Text style={styles.chipText}>Fill Ratna Sari</Text>
              </TouchableOpacity>
            </View>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 40 },
  header: { marginBottom: 16, marginTop: 8 },
  kicker: { fontSize: 12, fontWeight: '700', color: COLORS.accent, textTransform: 'uppercase' },
  title: { fontSize: 32, fontWeight: '800', color: COLORS.primary, marginTop: 2 },
  subtitle: { fontSize: 14, color: COLORS.textMuted, marginTop: 6, lineHeight: 20 },
  healthRow: { marginBottom: 14 },
  registerLinkRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 16,
  },
  muted: { fontSize: 14, color: COLORS.textMuted },
  link: { fontSize: 14, color: COLORS.primary, fontWeight: '700' },
  sandboxCard: { marginTop: 16, backgroundColor: COLORS.primarySoft, borderColor: '#C5E4E7' },
  sandboxTitle: { fontSize: 13, fontWeight: '700', color: COLORS.primaryDark },
  sandboxNote: { fontSize: 12, color: COLORS.textMuted, marginTop: 4, marginBottom: 10 },
  sandboxBtns: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  chipBtn: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
});
