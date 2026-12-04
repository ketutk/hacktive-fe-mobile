import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MandateStatus, subscriptionsApi } from '../../src/api/subscriptions.api';
import {
  Badge,
  BadgeTone,
  Card,
  ErrorBanner,
  InfoBanner,
  PrimaryButton,
} from '../../src/components/ui';
import { COLORS } from '../../src/theme/colors';
import { formatIdr } from '../../src/utils/money';

function statusTone(status: MandateStatus): BadgeTone {
  if (status === 'ACTIVE') return 'success';
  if (status === 'PAUSED') return 'warning';
  return 'danger';
}

export default function MandateDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const mandateId = Number(id);
  const router = useRouter();
  const queryClient = useQueryClient();

  const [mutating, setMutating] = useState(false);
  const [actionError, setActionError] = useState<unknown>(null);

  const detailQuery = useQuery({
    queryKey: ['subscription', mandateId],
    queryFn: () => subscriptionsApi.getDetail(mandateId),
    enabled: Number.isInteger(mandateId) && mandateId > 0,
  });

  const detail = detailQuery.data;

  const updateMandateStatus = async (status: MandateStatus, reason?: string) => {
    setActionError(null);
    setMutating(true);
    try {
      await subscriptionsApi.updateStatus(mandateId, status, reason);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['subscription', mandateId] }),
        queryClient.invalidateQueries({ queryKey: ['subscriptions'] }),
      ]);
    } catch (err) {
      setActionError(err);
    } finally {
      setMutating(false);
    }
  };

  const confirmTerminate = () => {
    Alert.alert(
      'Terminate Mandate?',
      'Termination is irreversible. To re-enable auto-debit later, you must register a new mandate with fresh biometric consent.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Terminate',
          style: 'destructive',
          onPress: () => void updateMandateStatus('TERMINATED', 'Cancelled by customer in mobile app'),
        },
      ]
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={detailQuery.isRefetching}
          onRefresh={() => {
            void detailQuery.refetch();
          }}
        />
      }
    >
      <ErrorBanner error={detailQuery.error ?? actionError} />

      {detail ? (
        <>
          <Card style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={styles.flex}>
                <Text style={styles.title}>{detail.biller.displayName}</Text>
                <Text style={styles.sub}>
                  {detail.biller.billerCode} • {detail.biller.category}
                </Text>
              </View>
              <Badge label={detail.status} tone={statusTone(detail.status)} />
            </View>

            <View style={styles.badgesRow}>
              <Badge
                label={detail.isBiometricVerified ? 'Biometric Verified' : 'Unverified'}
                tone={detail.isBiometricVerified ? 'teal' : 'neutral'}
              />
              <Badge label={`Cycle Day ${detail.billingCycleDay}`} tone="neutral" />
            </View>

            <DetailLine label="Customer Reference" value={detail.customerRefNumber} />
            <DetailLine
              label="Funding Account"
              value={`${detail.account.accountType} (${detail.account.accountNumber})`}
            />
            <DetailLine label="Last Amount" value={formatIdr(detail.lastDetectedAmount)} />
            <DetailLine label="BNI Fee" value={formatIdr(detail.bniFee)} />
            <DetailLine label="Estimated Monthly Total" value={formatIdr(detail.estimatedTotal)} />
          </Card>

          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Mandate Controls</Text>
            {detail.status === 'TERMINATED' ? (
              <>
                <InfoBanner
                  tone="warning"
                  title="Mandate Terminated"
                  body="This mandate is permanently terminated and cannot be resumed."
                />
                <PrimaryButton
                  title="Subscribe Again"
                  variant="accent"
                  onPress={() => router.push('/subscriptions/new')}
                />
              </>
            ) : (
              <View style={styles.btnStack}>
                {detail.status === 'ACTIVE' ? (
                  <PrimaryButton
                    title="Pause Mandate"
                    variant="outline"
                    onPress={() => void updateMandateStatus('PAUSED')}
                    loading={mutating}
                  />
                ) : (
                  <PrimaryButton
                    title="Resume Mandate"
                    onPress={() => void updateMandateStatus('ACTIVE')}
                    loading={mutating}
                  />
                )}
                <PrimaryButton
                  title="Terminate Mandate"
                  variant="danger"
                  onPress={confirmTerminate}
                  loading={mutating}
                />
              </View>
            )}
          </Card>

          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Recent Auto-Debit Transactions</Text>
            {detail.recentTransactions.length === 0 ? (
              <Text style={styles.emptyTx}>No auto-debit runs recorded yet for this mandate.</Text>
            ) : (
              detail.recentTransactions.map((tx) => (
                <View key={tx.transactionId} style={styles.txRow}>
                  <View style={styles.flex}>
                    <Text style={styles.txAmount}>{formatIdr(tx.totalDebited)}</Text>
                    <Text style={styles.txDate}>{tx.executedAt}</Text>
                  </View>
                  <Badge
                    label={tx.status}
                    tone={
                      tx.status === 'SUCCESS'
                        ? 'success'
                        : tx.status === 'FAILED'
                          ? 'danger'
                          : 'warning'
                    }
                  />
                </View>
              ))
            )}
          </Card>
        </>
      ) : null}
    </ScrollView>
  );
}

function DetailLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 40 },
  flex: { flex: 1, paddingRight: 8 },
  card: { marginBottom: 16 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  sub: { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  badgesRow: { flexDirection: 'row', gap: 8, marginTop: 12, marginBottom: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 12 },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEF3F5',
  },
  detailLabel: { fontSize: 13, color: COLORS.textMuted },
  detailValue: { fontSize: 13, fontWeight: '700', color: COLORS.text, maxWidth: '60%', textAlign: 'right' },
  btnStack: { gap: 10 },
  emptyTx: { fontSize: 13, color: COLORS.textMuted },
  txRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#EEF3F5',
  },
  txAmount: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  txDate: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
});
