import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import type { TransactionStatus } from '../../src/api/transactions.api';
import { maskAccount } from '../../src/features/subsync/derive';
import { groupTxByMonth, txChip } from '../../src/features/subsync/history';
import { useTransactions } from '../../src/hooks/queries';
import { useScreenRefresh } from '../../src/hooks/useScreenRefresh';
import { FilterChips } from '../../src/ui/molecules';
import { AppBar, type TransactionGroup, TransactionList } from '../../src/ui/organisms';
import { ScreenTemplate } from '../../src/ui/templates';
import { formatDate } from '../../src/utils/date';
import { formatRp } from '../../src/utils/money';

type Filter = 'ALL' | TransactionStatus;
const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: 'ALL', label: 'Semua' },
  { value: 'SUCCESS', label: 'Berhasil' },
  { value: 'FAILED', label: 'Gagal' },
  { value: 'RETRY_QUEUE', label: 'Dicoba ulang' },
];

/**
 * M-12 Riwayat transaksi SubSync (M12-1). Param `mandateId` membatasi ke satu langganan.
 * Container: query + pemformatan baris; tampilan daftar di organism TransactionList.
 */
export default function HistoryScreen() {
  const router = useRouter();
  const { mandateId } = useLocalSearchParams<{ mandateId?: string }>();
  const [filter, setFilter] = useState<Filter>('ALL');
  const q = useTransactions({ mandateId: mandateId ? Number(mandateId) : undefined, status: filter === 'ALL' ? undefined : filter });
  const refreshControl = useScreenRefresh([q]);

  const groups = useMemo<TransactionGroup[]>(
    () =>
      groupTxByMonth(q.data?.items ?? []).map((g) => ({
        key: g.key,
        label: g.label,
        rows: g.items.map((t) => ({
          id: t.transactionId,
          billerName: t.billerName ?? 'Langganan',
          category: t.category ?? 'SAAS',
          billerCode: t.billerCode ?? undefined,
          subtitle: t.accountNumber ? `${formatDate(t.executedAt)} · ${maskAccount(t.accountNumber)}` : formatDate(t.executedAt),
          amount: formatRp(t.totalDebited),
          status: txChip(t),
        })),
      })),
    [q.data],
  );

  return (
    <ScreenTemplate mode="static" sensitive header={<AppBar title="Riwayat Transaksi" back />} subHeader={<FilterChips options={FILTERS} value={filter} onChange={setFilter} />}>
      <TransactionList
        groups={groups}
        query={q}
        errorTitle="Riwayat belum bisa dimuat"
        empty={{ icon: 'receipt', title: 'Belum ada transaksi', message: filter === 'ALL' ? 'Debet autodebet yang sudah berjalan akan tampil di sini.' : 'Tidak ada transaksi dengan status ini.' }}
        refreshControl={refreshControl}
        onPressItem={(txId) => router.push({ pathname: '/subsync/receipt/[txId]', params: { txId: String(txId) } })}
      />
    </ScreenTemplate>
  );
}
