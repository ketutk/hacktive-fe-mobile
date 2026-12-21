import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  paymentFailed,
  todayKey,
  windowSpansNextMonth,
  type CalendarItem,
} from '../../../src/features/subsync/derive';
import { MandateRow } from '../../../src/ui/molecules/subsync/MandateRow';
import { PauseMandateDialog, type PauseTarget } from '../../../src/ui/organisms/subsync/PauseMandateDialog';
import { SummaryCard } from '../../../src/ui/organisms/subsync/SummaryCard';
import { SCREEN_PADDING, palette, radius, shadow } from '../../../src/theme';
import { AlertCard, AppBar, Button, Card, EmptyState, ErrorBanner, FilterChips, Icon, SectionHeader, Skeleton, StatusChip, Text, useToast } from '../../../src/ui';
import { getNow } from '../../../src/utils/clock';
import { formatDate, shiftMonth, toWib, monthKey } from '../../../src/utils/date';
import { formatPercent, formatRp } from '../../../src/utils/money';

/** M-03 Dashboard SubSync · Figma 2-266, empty state 10-82 (M03-1…M03-6, M14-1). */
export default function SubsyncDashboard() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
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
  const list = (mandates.data ?? []).filter((m) => m.status !== 'TERMINATED' && (filter === 'ALL' || m.category === filter));
  const noMandates = mandates.isSuccess && (mandates.data ?? []).filter((m) => m.status !== 'TERMINATED').length === 0;

  const openDetail = (id: number) => router.push({ pathname: '/subsync/[mandateId]', params: { mandateId: String(id) } });
  const pauseOf = (i: CalendarItem): PauseTarget => ({ mandateId: i.mandateId, name: i.displayName, amount: i.estimatedAmount, nextDue: i.effectiveDueDate });

  function refetchAll() {
    void cal.refetch();
    void mandates.refetch();
  }

  const failed = cal.isError || mandates.isError;
  const error = cal.error ?? mandates.error;

  return (
    <View style={styles.screen}>
      <View style={{ paddingTop: insets.top }}>
        <AppBar
          title="SubSync"
          back={() => router.replace('/home')}
          actions={[
            { icon: 'calendar', label: 'Kalender tagihan', onPress: () => router.push('/subsync/calendar') },
            { icon: 'plus', label: 'Tambah autodebet', onPress: () => router.push('/subsync/catalog') },
          ]}
        />
      </View>

      <ScrollView refreshControl={refreshControl} contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING, paddingBottom: 140, gap: 24 }} showsVerticalScrollIndicator={false}>
        <SummaryCard data={cal.data} loading={cal.isLoading} />

        {failed ? (
          <ErrorBanner title="Data SubSync gagal dimuat" error={error} onRetry={refetchAll} />
        ) : null}

        {noMandates && cal.isSuccess ? (
          <View style={{ gap: 20 }}>
            <EmptyState icon="calendar" title="Belum ada tagihan rutin" message="Daftarkan langganan atau tagihan pertamamu. Semua jadwal terkumpul di satu kalender dan didebet otomatis dari rekening wondr." />
            <Card elevated style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View style={styles.infoIcon}>
                <Icon name="faceId" size={22} color={palette.teal700} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="title">Biometrik cukup sekali</Text>
                <Text variant="bodySm" color={palette.gray600}>
                  Verifikasi Face ID atau sidik jari hanya saat mendaftar. Bulan berikutnya didebet otomatis.
                </Text>
              </View>
            </Card>
          </View>
        ) : (
          <>
            {/* M03-3 Perlu dicek */}
            {attention.length || low.length ? (
              <View style={{ gap: 12 }}>
                <SectionHeader title="Perlu dicek" />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: SCREEN_PADDING }} style={{ marginHorizontal: -SCREEN_PADDING }}>
                  <View style={{ width: SCREEN_PADDING - 12 }} />
                  {low.map((a) => (
                    <AlertCard
                      key={`low-${a.mandateId}-${a.dueDate}`}
                      kind="lowFunds"
                      title={`Saldo kurang ${formatRp(a.shortfall)} untuk ${a.name} ${formatDate(a.dueDate, { withYear: false })}`}
                      subtitle={`Tagihan ${formatRp(a.total)} · isi saldo sebelum tanggal debet`}
                      actions={[
                        { label: 'Top up / Transfer', primary: true, onPress: topUp },
                        { label: 'Cek', onPress: () => openDetail(a.mandateId) },
                      ]}
                    />
                  ))}
                  {attention.flatMap((i) => {
                    const cards = [];
                    if (i.priceHike?.detected) {
                      cards.push(
                        <AlertCard
                          key={`hike-${i.mandateId}`}
                          kind="priceHike"
                          title={`${i.displayName} naik ${formatPercent(i.priceHike.increasePercent)}`}
                          subtitle={`${formatRp(i.priceHike.previousAmount)} → ${formatRp(i.priceHike.currentAmount)} mulai ${formatDate(i.effectiveDueDate, { withYear: false })}`}
                          actions={[
                            { label: 'Cek', primary: true, onPress: () => openDetail(i.mandateId) },
                            { label: 'Jeda', onPress: () => setPause(pauseOf(i)) },
                          ]}
                        />
                      );
                    }
                    if (paymentFailed(i)) {
                      const retrying = i.paymentStatus === 'RETRY_QUEUE';
                      const txId = i.transactionId;
                      cards.push(
                        <AlertCard
                          key={`failed-${i.mandateId}`}
                          kind="failed"
                          title={retrying ? `Debet ${i.displayName} sedang dicoba ulang` : `Debet ${i.displayName} gagal`}
                          subtitle={`Tagihan ${formatRp(i.estimatedTotal)} · ${retrying ? 'dicoba ulang otomatis pukul 05.30 WIB' : 'belum terbayar bulan ini'}`}
                          actions={[
                            { label: 'Cek', primary: true, onPress: () => openDetail(i.mandateId) },
                            ...(txId ? [{ label: 'Lihat struk', onPress: () => router.push({ pathname: '/subsync/receipt/[txId]', params: { txId: String(txId) } }) }] : []),
                          ]}
                        />
                      );
                    }
                    return cards;
                  })}
                </ScrollView>
              </View>
            ) : null}

            {/* M03-4 Segera didebet */}
            {cal.isLoading ? (
              <Skeleton height={150} rounded={radius.card} />
            ) : soon.length ? (
              <View style={{ gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
                  <Text variant="h3">Segera didebet</Text>
                  <Text variant="caption" color={palette.gray600}>
                    7 hari ke depan
                  </Text>
                </View>
                <Card elevated style={{ paddingVertical: 4 }}>
                  {soon.map((i, idx) => (
                    <MandateRow
                      key={`${i.mandateId}-${i.effectiveDueDate}`}
                      category={i.category}
                      billerCode={i.billerCode}
                      name={i.displayName}
                      subtitle={formatDate(i.effectiveDueDate)}
                      amount={i.estimatedAmount}
                      approx={i.billingNature === 'DYNAMIC'}
                      divider={idx < soon.length - 1}
                      onPress={() => openDetail(i.mandateId)}
                      chip={
                        low.some((a) => a.mandateId === i.mandateId)
                          ? { label: 'Saldo kurang', tone: 'danger' }
                          : i.priceHike?.detected
                            ? { label: 'Tarif naik', tone: 'warning' }
                            : { label: countdownLabel(i.effectiveDueDate, today), tone: 'info' }
                      }
                    />
                  ))}
                </Card>
              </View>
            ) : null}

            {/* M03-5 Daftar langganan */}
            <View style={{ gap: 12 }}>
              <SectionHeader title="Langgananmu" />
              <FilterChips options={CATEGORY_FILTERS} value={filter} onChange={setFilter} inset={0} />
              {mandates.isLoading ? (
                <View style={{ gap: 12 }}>
                  <Skeleton height={64} rounded={radius.card} />
                  <Skeleton height={64} rounded={radius.card} />
                </View>
              ) : list.length === 0 ? (
                <Text variant="body" color={palette.gray600} align="center" style={{ paddingVertical: 24 }}>
                  Tidak ada langganan di kategori ini.
                </Text>
              ) : (
                <Card elevated style={{ paddingVertical: 4 }}>
                  {list.map((m, idx) => {
                    const meta = items.find((i) => i.mandateId === m.mandateId);
                    return (
                      <MandateRow
                        key={m.mandateId}
                        category={m.category}
                        billerCode={m.billerCode}
                        name={m.billerName}
                        subtitle={`Tiap tgl ${m.billingCycleDay}${accountLabelOf(m.accountId) ? ` · ${accountLabelOf(m.accountId)}` : ''}`}
                        amount={meta?.estimatedAmount ?? m.lastDetectedAmount}
                        approx={m.billingNature === 'DYNAMIC'}
                        divider={idx < list.length - 1}
                        onPress={() => openDetail(m.mandateId)}
                        chip={mandateChip({ status: m.status, priceHike: m.priceHike, paymentStatus: meta?.paymentStatus })}
                      />
                    );
                  })}
                </Card>
              )}
            </View>

            {/* M03-6 Teaser Bill Pocket */}
            <Card tone="teal" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={[styles.infoIcon, { backgroundColor: palette.white }]}>
                <Icon name="wallet" size={22} color={palette.teal700} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="title">Bill Pocket</Text>
                <Text variant="bodySm" color={palette.gray800}>
                  Sisihkan dana tagihan otomatis saat gajian.
                </Text>
              </View>
              <StatusChip label="Segera hadir" tone="neutral" />
            </Card>
          </>
        )}
      </ScrollView>

      {/* Tombol sticky */}
      <View style={styles.sticky} pointerEvents="box-none">
        <View style={[shadow.fab, { borderRadius: radius.pill }]}>
          <Button label={noMandates ? 'Tambah Langganan Pertama' : 'Tambah Autodebet'} icon="plus" onPress={() => router.push('/subsync/catalog')} />
        </View>
      </View>

      <PauseMandateDialog target={pause} onClose={() => setPause(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.gray25 },
  infoIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: palette.teal100, alignItems: 'center', justifyContent: 'center' },
  sticky: { position: 'absolute', left: SCREEN_PADDING, right: SCREEN_PADDING, bottom: 16 },
});
