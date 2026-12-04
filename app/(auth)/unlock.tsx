import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, ErrorBanner, PrimaryButton } from '../../src/components/ui';
import { useAuth } from '../../src/context/AuthContext';
import { COLORS } from '../../src/theme/colors';

export default function UnlockScreen() {
  const { unlockWithBiometrics, unlockFallbackToPassword } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const handleUnlock = async () => {
    setError(null);
    setLoading(true);
    try {
      const ok = await unlockWithBiometrics();
      if (!ok) {
        setError(new Error('Biometric unlock cancelled or session expired.'));
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Card>
          <Text style={styles.title}>Unlock wondr SubSync</Text>
          <Text style={styles.subtitle}>
            Verify with Face ID or Fingerprint to unlock your stored session.
          </Text>

          <ErrorBanner error={error} />

          <PrimaryButton
            title="Unlock with Biometrics"
            onPress={handleUnlock}
            loading={loading}
          />
          <PrimaryButton
            title="Use Email & Password"
            variant="outline"
            onPress={unlockFallbackToPassword}
            style={styles.secondaryBtn}
          />
        </Card>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.primary },
  container: { flex: 1, justifyContent: 'center', padding: 20 },
  title: { fontSize: 24, fontWeight: '800', color: COLORS.primary },
  subtitle: { fontSize: 14, color: COLORS.textMuted, marginTop: 6, marginBottom: 18, lineHeight: 20 },
  secondaryBtn: { marginTop: 12 },
});
