import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { checkBackendHealth, RAW_BASE_URL } from '../../src/api/client';
import { Badge, Card, InfoBanner, PrimaryButton } from '../../src/components/ui';
import { useAuth } from '../../src/context/AuthContext';
import { tokenStorage } from '../../src/services/token-storage';
import { COLORS } from '../../src/theme/colors';

export default function ProfileScreen() {
  const { user, logout } = useAuth();
  const [deviceId, setDeviceId] = useState('');
  const [healthText, setHealthText] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    void tokenStorage.getOrCreateDeviceId().then(setDeviceId);
  }, []);

  const handleCheckHealth = async () => {
    setChecking(true);
    try {
      const res = await checkBackendHealth();
      setHealthText(`status=${res.status}, database=${res.database ?? 'unknown'}`);
    } catch (err) {
      setHealthText(err instanceof Error ? err.message : 'Health check failed');
    } finally {
      setChecking(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Card style={styles.card}>
        <View style={styles.headerRow}>
          <Text style={styles.name}>{user?.fullName}</Text>
          <Badge label={user?.status ?? 'ACTIVE'} tone="success" />
        </View>
        <InfoLine label="CIF Number" value={user?.cifNumber ?? '-'} />
        <InfoLine label="Email" value={user?.email ?? '-'} />
        <InfoLine label="Phone" value={user?.phoneNumber ?? '-'} />
        <InfoLine label="User ID" value={String(user?.userId ?? '-')} />
      </Card>

      <Card style={styles.card}>
        <Text style={styles.sectionTitle}>Device & Environment</Text>
        <InfoLine label="API Base URL" value={RAW_BASE_URL} />
        <InfoLine label="Device Label" value={tokenStorage.getDeviceInfoLabel()} />
        <InfoLine label="Device ID" value={deviceId || '...'} />

        {healthText ? (
          <InfoBanner tone="teal" title="Backend Health" body={healthText} />
        ) : null}

        <PrimaryButton
          title="Test Backend Connection (/health)"
          variant="outline"
          onPress={handleCheckHealth}
          loading={checking}
          style={styles.testBtn}
        />
      </Card>

      <PrimaryButton
        title="Sign Out"
        variant="danger"
        onPress={handleLogout}
        loading={loggingOut}
      />
    </ScrollView>
  );
}

function InfoLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 32 },
  card: { marginBottom: 16 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  name: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 10 },
  infoRow: {
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEF3F5',
  },
  infoLabel: { fontSize: 12, color: COLORS.textMuted },
  infoValue: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginTop: 2 },
  testBtn: { marginTop: 8 },
});
