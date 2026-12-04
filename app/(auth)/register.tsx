import { Link } from 'expo-router';
import React, { useState } from 'react';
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
import { ApiError } from '../../src/api/errors';
import { Card, ErrorBanner, FormInput, InfoBanner, PrimaryButton } from '../../src/components/ui';
import { useAuth } from '../../src/context/AuthContext';
import { COLORS } from '../../src/theme/colors';

function makeRandomCif(): string {
  const num = Math.floor(100000 + Math.random() * 899999);
  return `CIF${num}`;
}

export default function RegisterScreen() {
  const { registerAndLogin } = useAuth();
  const [cifNumber, setCifNumber] = useState(makeRandomCif);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const fieldError = (field: string) =>
    error instanceof ApiError ? error.getFieldError(field) : undefined;

  const handleRegister = async () => {
    setError(null);
    if (!cifNumber.trim() || !fullName.trim() || !email.trim() || !phoneNumber.trim() || !password) {
      setError(new Error('All fields are required.'));
      return;
    }

    setSubmitting(true);
    try {
      await registerAndLogin({
        cifNumber,
        fullName,
        email,
        phoneNumber,
        password,
      });
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={styles.title}>Customer Registration</Text>
            <Text style={styles.subtitle}>
              Creates a customer user via POST /auth/customer/register and signs you in
              automatically.
            </Text>
          </View>

          <InfoBanner
            tone="teal"
            title="Sandbox Note on Funding Accounts"
            body="Newly registered users start with 0 BNI funding accounts until provisioned in Oracle DB. To test subscription mandates immediately, you can also sign in with seeded user dimas.aditya@gmail.com."
          />

          <Card>
            <ErrorBanner error={error} />

            <View style={styles.cifRow}>
              <View style={styles.flex}>
                <FormInput
                  label="CIF Number"
                  value={cifNumber}
                  onChangeText={setCifNumber}
                  placeholder="CIF991099"
                  autoCapitalize="characters"
                  maxLength={15}
                  hint="1–15 chars, unique per customer"
                  error={fieldError('cifNumber')}
                />
              </View>
              <TouchableOpacity
                style={styles.genBtn}
                onPress={() => setCifNumber(makeRandomCif())}
              >
                <Text style={styles.genBtnText}>Random</Text>
              </TouchableOpacity>
            </View>

            <FormInput
              label="Full Name"
              value={fullName}
              onChangeText={setFullName}
              placeholder="Budi Santoso"
              error={fieldError('fullName')}
            />

            <FormInput
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="budi.santoso@gmail.com"
              autoCapitalize="none"
              keyboardType="email-address"
              error={fieldError('email')}
            />

            <FormInput
              label="Phone Number"
              value={phoneNumber}
              onChangeText={setPhoneNumber}
              placeholder="081234567890"
              keyboardType="phone-pad"
              hint="Format: +62... or 08... (7–20 chars)"
              error={fieldError('phoneNumber')}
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

            <PrimaryButton
              title="Register & Sign In"
              onPress={handleRegister}
              loading={submitting}
            />

            <View style={styles.loginLinkRow}>
              <Text style={styles.muted}>Already registered? </Text>
              <Link href="/(auth)/login" asChild>
                <TouchableOpacity>
                  <Text style={styles.link}>Back to Sign In</Text>
                </TouchableOpacity>
              </Link>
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
  header: { marginBottom: 14, marginTop: 4 },
  title: { fontSize: 26, fontWeight: '800', color: COLORS.primary },
  subtitle: { fontSize: 13, color: COLORS.textMuted, marginTop: 4, lineHeight: 19 },
  cifRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  genBtn: {
    marginTop: 26,
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primary,
    justifyContent: 'center',
  },
  genBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  loginLinkRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 16 },
  muted: { fontSize: 14, color: COLORS.textMuted },
  link: { fontSize: 14, color: COLORS.primary, fontWeight: '700' },
});
