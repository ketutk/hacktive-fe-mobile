import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAccounts, useCalendar, useMandates } from '../../../src/hooks/queries';
import { useScreenRefresh } from '../../../src/hooks/useScreenRefresh';
import {
  CATEGORY_FILTERS,
  countdownLabel,
  dueWithin,
  lowFundsAlerts,
  maskAccount,
  mandateChip,
  needsAttention,
  todayKey,
  windowSpansNextMonth,
  type CalendarItem,
} from '../../../src/features/subsync/derive';
import { AppBar, Button, EmptyState, ErrorBanner, useToast } from '../../../src/ui';
import { FloatingAction, InfoCard, type MandateRowItem } from '../../../src/ui/molecules';
import { AttentionCarousel, PauseMandateDialog, SubscriptionList, SummaryCard, UpcomingDebits, type PauseTarget } from '../../../src/ui/organisms';
import { ScreenTemplate } from '../../../src/ui/templates';
import { getNow } from '../../../src/utils/clock';
import { formatDate, shiftMonth, toWib, monthKey } from '../../../src/utils/date';

/**
 * M-03 Dashboard SubSync · Figma 2-266, empty state 10-82 (M03-1…M03-6, M14-1).
 * Container: mengambil data (kalender, mandat, rekening), menurunkan baris tampilan, dan menangani navigasi.
 * Tata letak oleh ScreenTemplate; tiap seksi adalah organism.
 */
export default function SubsyncDashboard() {
  const router = useRouter();
  const toast = useToast();
  const now = getNow();
  const today = todayKey(now);
  const t = toWib(now);
  const thisMonth = monthKey(t.year, t.month);
  const spans = windowSpansNextMonth(today, 7);

  const cal = useCalendar();
  const nextCal = useCalendar(shiftMonth(thisMonth, 1), { enabled: spans });
  const mandates = useMandates();
  const accounts = useAccounts();
  const refreshControl = useScreenRefresh([cal, { ...nextCal, isEnabled: spans }, mandates, accounts]);
  const [filter, setFilter] = useState<(typeof CATEGORY_FILTERS)[number]['value']>('ALL');
  const [pause, setPause] = useState<PauseTarget | null>(null);

  const items = cal.data?.items ?? [];
  const attention = items.filter(needsAttention);
  const soon = useMemo(() => dueWithin([...items, ...(spans ? nextCal.data?.items ?? [] : [])], today, 7), [items, nextCal.data, spans, today]);
  // Rekening sumber dana per mandat (bukan `fundingSummary` BE-08, yang hanya rekening utama).
  const accountLabelOf = (accountId: number) => {
    const a = accounts.data?.find((x) => x.accountId === accountId);
    return a ? maskAccount(a.accountNumber) : '';
  };
  // PRD §5.3 "Saldo kurang (pengingat)": saldo rekening sumber vs debet 7 hari ke depan.
  const low = useMemo(
    () =>
      lowFundsAlerts(
        soon,
        (id) => mandates.data?.find((m) => m.mandateId === id)?.accountId,
        (id) => accounts.data?.find((a) => a.accountId === id)?.balance
      ),
    [soon, mandates.data, accounts.data]
  );
  const topUp = () => toast.show('Top up tersedia di menu utama wondr. Fitur ini belum terhubung di versi demo.', 'info');
  const active = (mandates.data ?? []).filter((m) => m.status !== 'TERMINATED');
  const noMandates = mandates.isSuccess && active.length === 0;

  // — baris tampilan (data → props MandateRow) —
  const soonRows: MandateRowItem[] = soon.map((i) => ({
    key: `${i.mandateId}-${i.effectiveDueDate}`,
    mandateId: i.mandateId,
    category: i.category,
    billerCode: i.billerCode,
    name: i.displayName,
    subtitle: formatDate(i.effectiveDueDate),
    amount: i.estimatedAmount,
    approx: i.billingNature === 'DYNAMIC',
    chip: low.some((a) => a.mandateId === i.mandateId)
      ? { label: 'Saldo kurang', tone: 'danger' }
      : i.priceHike?.detected
        ? { label: 'Tarif naik', tone: 'warning' }
        : { label: countdownLabel(i.effectiveDueDate, today), tone: 'info' },
  }));
  const listRows: MandateRowItem[] = active
    .filter((m) => filter === 'ALL' || m.category === filter)
    .map((m) => {
      const meta = items.find((i) => i.mandateId === m.mandateId);
      const account = accountLabelOf(m.accountId);
      return {
        key: m.mandateId,
        mandateId: m.mandateId,
        category: m.category,
        billerCode: m.billerCode,
        name: m.billerName,
        subtitle: `Tiap tgl ${m.billingCycleDay}${account ? ` · ${account}` : ''}`,
        amount: meta?.estimatedAmount ?? m.lastDetectedAmount,
        approx: m.billingNature === 'DYNAMIC',
        chip: mandateChip({ status: m.status, priceHike: m.priceHike, paymentStatus: meta?.paymentStatus }),
      };
    });

  const openDetail = (id: number) => router.push({ pathname: '/subsync/[mandateId]', params: { mandateId: String(id) } });
  const openReceipt = (txId: number) => router.push({ pathname: '/subsync/receipt/[txId]', params: { txId: String(txId) } });
  const pauseOf = (i: CalendarItem): PauseTarget => ({ mandateId: i.mandateId, name: i.displayName, amount: i.estimatedAmount, nextDue: i.effectiveDueDate });

  function refetchAll() {
    void cal.refetch();
    void mandates.refetch();
  }

  // MX-2: data lama tetap tampil saat refetch gagal (toast global); banner hanya bila belum ada data.
  const calFailed = cal.isError && !cal.data;
  const mandatesFailed = mandates.isError && !mandates.data;
  const failed = calFailed || mandatesFailed;
  const error = calFailed ? cal.error : mandates.error;

  return (
    <ScreenTemplate
      sensitive
      edges={['top']}
      gap={24}
      refreshControl={refreshControl}
      header={
        <AppBar
          title="SubSync"
          back={() => router.replace('/home')}
          actions={[
            { icon: 'calendar', label: 'Kalender tagihan', onPress: () => router.push('/subsync/calendar') },
            { icon: 'plus', label: 'Tambah autodebet', onPress: () => router.push('/subsync/catalog') },
          ]}
        />
      }
      floating={
        <FloatingAction>
          <Button label={noMandates ? 'Tambah Langganan Pertama' : 'Tambah Autodebet'} icon="plus" onPress={() => router.push('/subsync/catalog')} />
        </FloatingAction>
      }
    >
      <SummaryCard data={cal.data} loading={cal.isLoading} />

      {failed ? <ErrorBanner title="Data SubSync gagal dimuat" error={error} onRetry={refetchAll} /> : null}

      {noMandates && cal.isSuccess ? (
        <View style={styles.empty}>
          <EmptyState icon="calendar" title="Belum ada tagihan rutin" message="Daftarkan langganan atau tagihan pertamamu. Semua jadwal terkumpul di satu kalender dan didebet otomatis dari rekening wondr." />
          <InfoCard icon="faceId" title="Biometrik cukup sekali" message="Verifikasi Face ID atau sidik jari hanya saat mendaftar. Bulan berikutnya didebet otomatis." />
        </View>
      ) : (
        <>
          {/* M03-3 */}
          <AttentionCarousel lowFunds={low} items={attention} onTopUp={topUp} onCheck={openDetail} onPause={(i) => setPause(pauseOf(i))} onReceipt={openReceipt} />
          {/* M03-4 */}
          <UpcomingDebits rows={soonRows} loading={cal.isLoading} onPress={openDetail} />
          {/* M03-5 */}
          <SubscriptionList rows={listRows} loading={mandates.isLoading} filters={CATEGORY_FILTERS} filter={filter} onFilterChange={setFilter} onPress={openDetail} />
          {/* M03-6 */}
          <InfoCard tone="teal" icon="wallet" title="Bill Pocket" message="Sisihkan dana tagihan otomatis saat gajian." badge="Segera hadir" />
        </>
      )}

      <PauseMandateDialog target={pause} onClose={() => setPause(null)} />
    </ScreenTemplate>
  );
}

const styles = StyleSheet.create({
  empty: { gap: 20 },
});
