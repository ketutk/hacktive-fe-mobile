import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MandateStatus, subscriptionsApi } from '../../src/api/subscriptions.api';
import { Badge, BadgeTone, Card, ErrorBanner, PrimaryButton } from '../../src/components/ui';
import { COLORS } from '../../src/theme/colors';
import { formatIdr } from '../../src/utils/money';

const FILTERS: Array<{ label: string; value?: MandateStatus }> = [
  { label: 'All' },
  { label: 'Active', value: 'ACTIVE' },
  { label: 'Paused', value: 'PAUSED' },
  { label: 'Terminated', value: 'TERMINATED' },
];

function mandateTone(status: MandateStatus): BadgeTone {
  if (status === 'ACTIVE') return 'success';
  if (status === 'PAUSED') return 'warning';
  return 'danger';
}

export default function SubscriptionsScreen() {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<MandateStatus | undefined>(undefined);

  const listQuery = useQuery({
    queryKey: ['subscriptions', statusFilter ?? 'ALL'],
    queryFn: () => subscriptionsApi.list(statusFilter ? { status: statusFilter } : undefined),
  });

  const mandates = listQuery.data ?? [];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={listQuery.isRefetching}
          onRefresh={() => {
            void listQuery.refetch();
          }}
        />
      }
    >
      <PrimaryButton
        title="+ New Subscription Mandate"
        variant="accent"
        onPress={() => router.push('/subscriptions/new')}
        style={styles.newBtn}
      />

      <View style={styles.filterRow}>
        {FILTERS.map((f) => {
          const selected = f.value === statusFilter;
          return (
            <TouchableOpacity
              key={f.label}
              onPress={() => setStatusFilter(f.value)}
              style={[styles.filterChip, selected && styles.filterChipActive]}
            >
              <Text style={[styles.filterText, selected && styles.filterTextActive]}>
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ErrorBanner error={listQuery.error} />

      {!listQuery.isLoading && mandates.length === 0 ? (
        <Card>
          <Text style={styles.emptyTitle}>No subscription mandates</Text>
          <Text style={styles.emptyBody}>
            Tap "+ New Subscription Mandate" above to pick a biller, select an active funding
            account, and authorize auto-debit with your biometrics.
          </Text>
        </Card>
      ) : null}

      {mandates.map((m) => (
        <TouchableOpacity
          key={m.mandateId}
          activeOpacity={0.75}
          onPress={() => router.push(`/subscriptions/${m.mandateId}`)}
        >
          <Card style={styles.mandateCard}>
            <View style={styles.rowBetween}>
              <View style={styles.flex}>
                <Text style={styles.billerName}>{m.billerName}</Text>
                <Text style={styles.refText}>
                  Ref: {m.customerRefNumber} • Day {m.billingCycleDay}
                </Text>
              </View>
              <Badge label={m.status} tone={mandateTone(m.status)} />
            </View>

            <View style={styles.bottomRow}>
              <Text style={styles.amount}>
                {m.billingNature === 'DYNAMIC' && m.lastDetectedAmount === '0.00'
                  ? `Dynamic (+ ${formatIdr(m.bniFee)} fee)`
                  : `${formatIdr(m.estimatedTotal)} / mo`}
              </Text>
              <Badge
                label={m.isBiometricVerified ? 'Biometric Verified' : 'Not Verified'}
                tone={m.isBiometricVerified ? 'teal' : 'neutral'}
              />
            </View>
          </Card>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 32 },
  flex: { flex: 1, paddingRight: 8 },
  newBtn: { marginBottom: 14 },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 14, flexWrap: 'wrap' },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterText: { fontSize: 13, fontWeight: '600', color: COLORS.textMuted },
  filterTextActive: { color: '#FFFFFF' },
  mandateCard: { marginBottom: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  billerName: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  refText: { fontSize: 13, color: COLORS.textMuted, marginTop: 3 },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
  },
  amount: { fontSize: 15, fontWeight: '800', color: COLORS.primary },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 6 },
  emptyBody: { fontSize: 13, lineHeight: 19, color: COLORS.textMuted },
});
