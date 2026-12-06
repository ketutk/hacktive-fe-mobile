import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { TransactionStatus } from '../../src/api/transactions.api';
import { maskAccount } from '../../src/features/subsync/derive';
import { groupTxByMonth, txChip } from '../../src/features/subsync/history';
import { useTransactions } from '../../src/hooks/queries';
import { SCREEN_PADDING, palette, radius } from '../../src/theme';
import { AppBar, Banner, BillerLogo, Card, EmptyState, FilterChips, ListItem, Skeleton, StatusChip, Text } from '../../src/ui';
import { formatDate } from '../../src/utils/date';
import { errorMessage, errorRequestId } from '../../src/utils/errors';
import { formatRp } from '../../src/utils/money';

type Filter = 'ALL' | TransactionStatus;
const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: 'ALL', label: 'Semua' },
  { value: 'SUCCESS', label: 'Berhasil' },
  { value: 'FAILED', label: 'Gagal' },
  { value: 'RETRY_QUEUE', label: 'Dicoba ulang' },
];

/** M-12 Riwayat transaksi SubSync (M12-1). Param `mandateId` membatasi ke satu langganan. */
export default function HistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { mandateId } = useLocalSearchParams<{ mandateId?: string }>();
  const [filter, setFilter] = useState<Filter>('ALL');
  const q = useTransactions({ mandateId: mandateId ? Number(mandateId) : undefined, status: filter === 'ALL' ? undefined : filter });
  const groups = useMemo(() => groupTxByMonth(q.data?.items ?? []), [q.data]);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppBar title="Riwayat Transaksi" back />
      <FilterChips options={FILTERS} value={filter} onChange={setFilter} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING, paddingTop: 16, paddingBottom: insets.bottom + 24, gap: 16 }}>
        {q.isError ? (
          <Banner tone="danger" title="Riwayat belum bisa dimuat" message={`${errorMessage(q.error)}${errorRequestId(q.error) ? ` (ID: ${errorRequestId(q.error)})` : ''}`} actionLabel="Coba lagi" onAction={() => void q.refetch()} />
        ) : q.isLoading ? (
          <Card style={{ padding: 16, gap: 16 }}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <Skeleton width={40} height={40} rounded={radius.md} />
                <View style={{ flex: 1, gap: 8 }}>
                  <Skeleton width="50%" height={16} />
                  <Skeleton width="70%" height={12} />
                </View>
              </View>
            ))}
          </Card>
        ) : groups.length === 0 ? (
          <EmptyState icon="receipt" title="Belum ada transaksi" message={filter === 'ALL' ? 'Debet autodebet yang sudah berjalan akan tampil di sini.' : 'Tidak ada transaksi dengan status ini.'} />
        ) : (
          groups.map((g) => (
            <View key={g.key} style={{ gap: 8 }}>
              <Text variant="label" color={palette.gray600}>
                {g.label}
              </Text>
              <Card elevated style={{ paddingHorizontal: 16 }}>
                {g.items.map((t, i) => {
                  const chip = txChip(t);
                  return (
                    <ListItem
                      key={t.transactionId}
                      divider={i < g.items.length - 1}
                      left={<BillerLogo category={t.category ?? 'SAAS'} billerCode={t.billerCode ?? undefined} />}
                      title={t.billerName ?? 'Langganan'}
                      subtitle={t.accountNumber ? `${formatDate(t.executedAt)} · ${maskAccount(t.accountNumber)}` : formatDate(t.executedAt)}
                      right={
                        <Text variant="title" style={{ fontVariant: ['tabular-nums'] }}>
                          {formatRp(t.totalDebited)}
                        </Text>
                      }
                      rightSub={<StatusChip label={chip.label} tone={chip.tone} />}
                      onPress={() => router.push({ pathname: '/subsync/receipt/[txId]', params: { txId: String(t.transactionId) } })}
                    />
                  );
                })}
              </Card>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.gray25 },
});
