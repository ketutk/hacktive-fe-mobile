import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { accountsApi, AccountStatus } from '../../src/api/accounts.api';
import {
  Badge,
  BadgeTone,
  Card,
  ErrorBanner,
  InfoBanner,
  PrimaryButton,
} from '../../src/components/ui';
import { useAuth } from '../../src/context/AuthContext';
import { COLORS } from '../../src/theme/colors';
import { formatIdr, sumMoney } from '../../src/utils/money';

function statusTone(status: AccountStatus): BadgeTone {
  if (status === 'ACTIVE') return 'success';
  if (status === 'DORMANT') return 'warning';
  return 'danger';
}

export default function AccountsScreen() {
  const { user, logout } = useAuth();
  const router = useRouter();

  const accountsQuery = useQuery({
    queryKey: ['accounts', 'me'],
    queryFn: () => accountsApi.getMyAccounts(),
  });

  const accounts = accountsQuery.data ?? [];
  const activeBalances = accounts.filter((a) => a.status === 'ACTIVE').map((a) => a.balance);
  const totalActiveBalance = sumMoney(activeBalances);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={accountsQuery.isRefetching}
          onRefresh={() => {
            void accountsQuery.refetch();
          }}
        />
      }
    >
      <Card style={styles.heroCard}>
        <Text style={styles.heroGreeting}>Welcome back, {user?.fullName ?? 'Customer'}</Text>
        <Text style={styles.heroMeta}>
          CIF {user?.cifNumber} • {user?.email}
        </Text>
        <View style={styles.balanceBlock}>
          <Text style={styles.balanceLabel}>Total Active Balance</Text>
          <Text style={styles.balanceValue}>{formatIdr(totalActiveBalance)}</Text>
        </View>
      </Card>

      <View style={styles.actionsRow}>
        <PrimaryButton
          title="+ New Subscription"
          variant="accent"
          onPress={() => router.push('/subscriptions/new')}
          style={styles.actionBtn}
        />
        <PrimaryButton
          title="Biometric Setup"
          variant="outline"
          onPress={() => router.push('/(tabs)/biometrics')}
          style={styles.actionBtn}
        />
      </View>

      <Text style={styles.sectionTitle}>Your Funding Accounts</Text>

      <ErrorBanner error={accountsQuery.error} />

      {!accountsQuery.isLoading && accounts.length === 0 ? (
        <Card>
          <InfoBanner
            tone="warning"
            title="No BNI Accounts Found"
            body="Your customer profile exists, but core-be only exposes GET /api/v1/accounts/me (there is no POST /api/v1/accounts endpoint yet). Newly registered users start with 0 accounts until provisioned in Oracle DB."
          />
          <Text style={styles.emptyGuide}>
            To test creating subscriptions right away, sign out and use seeded customer{' '}
            <Text style={styles.bold}>dimas.aditya@gmail.com</Text> (password{' '}
            <Text style={styles.bold}>Password123!</Text>), or insert a row in Oracle{' '}
            <Text style={styles.bold}>ACCOUNTS</Text> (see MVP_FEATURES.md).
          </Text>
          <PrimaryButton
            title="Switch to Seeded Sandbox Account"
            variant="outline"
            onPress={logout}
            style={styles.switchBtn}
          />
        </Card>
      ) : null}

      {accounts.map((acc) => (
        <Card key={acc.accountId} style={styles.accountCard}>
          <View style={styles.rowBetween}>
            <View>
              <Text style={styles.accountType}>{acc.accountType}</Text>
              <Text style={styles.accountNum}>{acc.accountNumber}</Text>
            </View>
            <Badge label={acc.status} tone={statusTone(acc.status)} />
          </View>
          <View style={styles.accountBottom}>
            <Text style={styles.accountBal}>{formatIdr(acc.balance)}</Text>
            <Text style={styles.accountId}>ID #{acc.accountId}</Text>
          </View>
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 32 },
  heroCard: { backgroundColor: COLORS.primary, borderColor: COLORS.primaryDark },
  heroGreeting: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  heroMeta: { fontSize: 12, color: '#CDE5E8', marginTop: 4 },
  balanceBlock: { marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderTopColor: '#1E7681' },
  balanceLabel: { fontSize: 12, color: '#CDE5E8' },
  balanceValue: { fontSize: 26, fontWeight: '800', color: '#FFFFFF', marginTop: 4 },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 14, marginBottom: 20 },
  actionBtn: { flex: 1 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 10 },
  accountCard: { marginBottom: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  accountType: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  accountNum: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  accountBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: 14,
  },
  accountBal: { fontSize: 20, fontWeight: '800', color: COLORS.primary },
  accountId: { fontSize: 12, color: COLORS.textMuted },
  emptyGuide: { fontSize: 13, lineHeight: 19, color: COLORS.textMuted, marginBottom: 12 },
  bold: { fontWeight: '700', color: COLORS.text },
  switchBtn: { marginTop: 4 },
});
