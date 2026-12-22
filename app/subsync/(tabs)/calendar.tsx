import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Decimal } from 'decimal.js';
import { groupByWeek, longDateLabel, mandateChip, monthGrid, shortDateLabel, todayKey, type CalendarItem } from '../../../src/features/subsync/derive';
import { useCalendar, useMandates, usePreferences } from '../../../src/hooks/queries';
import { useScreenRefresh } from '../../../src/hooks/useScreenRefresh';
import { type CategoryKey } from '../../../src/theme';
import { Button } from '../../../src/ui/atoms';
import { CategoryLegend, EmptyState, ErrorBanner, FloatingAction, MandateListCard, type MandateRowItem, MonthSwitcher, SegmentedTabs, SkeletonRows, StatItem } from '../../../src/ui/molecules';
import { AppBar, type CalendarDot, CalendarGrid, WeekAgendaList } from '../../../src/ui/organisms';
import { ScreenTemplate } from '../../../src/ui/templates';
import { getNow } from '../../../src/utils/clock';
import { diffDays, formatDate, formatMonth, monthKey, parseMonthKey, shiftMonth, toWib } from '../../../src/utils/date';

type View_ = 'month' | 'list';

/**
 * M-04 Kalender Tagihan · Figma 1-283, kosong 16-8034 (M04-1…M04-6).
 * Container: state bulan/tampilan/tanggal terpilih + turunan data kalender. Tampilan oleh molecule/organism.
 */
export default function CalendarScreen() {
  const router = useRouter();
  const now = getNow();
  const today = todayKey(now);
  const t = toWib(now);

  const [month, setMonth] = useState(monthKey(t.year, t.month));
  const [view, setView] = useState<View_>('month');
  const [picked, setPicked] = useState<number | null>(null);
  // Fokus tanggal dari layar lain (mis. "Lihat di Kalender" di M-08): `?focus=YYYY-MM-DD`.
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  useEffect(() => {
    if (focus && /^\d{4}-\d{2}-\d{2}$/.test(focus)) {
      setMonth(focus.slice(0, 7));
      setPicked(Number(focus.slice(8)));
      setView('month');
    }
  }, [focus]);

  const cal = useCalendar(month);
  const mandates = useMandates();
  const prefs = usePreferences();
  const refreshControl = useScreenRefresh([cal, mandates]);
  const { year, month: m } = parseMonthKey(month);

  const items = cal.data?.items ?? [];
  const reminderDays = prefs.data?.isEnabled ? prefs.data.daysBefore : null;

  const byDay = useMemo(() => {
    const map: Record<number, CalendarItem[]> = {};
    for (const i of items) {
      const d = Number(i.effectiveDueDate.slice(8, 10));
      (map[d] ??= []).push(i);
    }
    return map;
  }, [items]);

  const dotsByDay = useMemo(() => {
    const out: Record<number, CalendarDot[]> = {};
    for (const [d, list] of Object.entries(byDay)) {
      out[Number(d)] = list.map((i) => ({ category: i.category, paid: i.paymentStatus === 'PAID', paused: i.status === 'PAUSED' }));
    }
    return out;
  }, [byDay]);

  // Default pilihan: tanggal tagih terdekat (>= hari ini) pada bulan ini, kalau tidak ada tanggal pertama yang berisi.
  const defaultDay = useMemo(() => {
    const days = Object.keys(byDay).map(Number).sort((a, b) => a - b);
    if (!days.length) return null;
    const upcoming = days.find((d) => diffDays(today, `${month}-${String(d).padStart(2, '0')}`) >= 0);
    return upcoming ?? days[0];
  }, [byDay, today, month]);
  const selected = picked ?? defaultDay;
  const selectedItems = selected ? byDay[selected] ?? [] : [];

  const total = new Decimal(cal.data?.totalEstimatedWithFees ?? 0);
  const paid = new Decimal(cal.data?.totalPaid ?? 0);
  const upcoming = cal.data?.totalUpcoming ? new Decimal(cal.data.totalUpcoming) : Decimal.max(total.minus(paid), 0);

  const hasAnyMandate = (mandates.data ?? []).some((x) => x.status !== 'TERMINATED');
  const openDetail = (id: number) => router.push({ pathname: '/subsync/[mandateId]', params: { mandateId: String(id) } });
  const categoriesPresent = [...new Set(items.map((i) => i.category))] as CategoryKey[];
  const isEmpty = cal.isSuccess && items.length === 0;

  function go(delta: number) {
    setMonth((k) => shiftMonth(k, delta));
    setPicked(null);
  }

  function detailSubtitle(i: CalendarItem): string {
    if (i.status === 'PAUSED') return 'Dijeda · tidak didebet sampai dilanjutkan';
    if (i.billingNature === 'DYNAMIC' && reminderDays !== null) {
      const official = shiftDateKey(i.effectiveDueDate, -reminderDays);
      return `Nominal resmi keluar ${formatDate(official, { withYear: false })} (H-${reminderDays})`;
    }
    return `Didebet 05.15 WIB${reminderDays !== null ? ` · pengingat H-${reminderDays}` : ''}`;
  }

  // — baris tampilan —
  const toRow = (i: CalendarItem, subtitle: string): MandateRowItem => ({
    key: i.mandateId,
    mandateId: i.mandateId,
    category: i.category,
    billerCode: i.billerCode,
    name: i.displayName,
    subtitle,
    amount: i.estimatedAmount,
    approx: i.billingNature === 'DYNAMIC',
    chip: mandateChip(i),
  });
  const dayRows = selectedItems.map((i) => ({ ...toRow(i, detailSubtitle(i)), subtitleLines: 3 }));
  const weekGroups = groupByWeek(items).map((g) => ({ key: g.key, label: g.label, rows: g.items.map((i) => toRow(i, shortDateLabel(i.effectiveDueDate))) }));
  const stat = (v: Decimal) => (cal.isLoading ? null : v.toFixed(2));

  return (
    <ScreenTemplate
      edges={['top']}
      refreshControl={refreshControl}
      header={<AppBar title="Kalender Tagihan" back={() => router.replace('/subsync')} />}
      floating={
        isEmpty && !hasAnyMandate ? (
          <FloatingAction>
            <Button label="Tambah Langganan Pertama" icon="plus" onPress={() => router.push('/subsync/catalog')} />
          </FloatingAction>
        ) : undefined
      }
    >
      {/* M04-1 */}
      <MonthSwitcher
        label={formatMonth(month)}
        onPrev={() => go(-1)}
        onNext={() => go(1)}
        right={
          <SegmentedTabs<View_>
            size="sm"
            value={view}
            onChange={setView}
            options={[
              { value: 'month', label: 'Bulan' },
              { value: 'list', label: 'Daftar' },
            ]}
          />
        }
      />

      {/* M04-2 */}
      <View style={styles.strip}>
        <StatItem label="Total bulan ini" value={stat(total)} />
        <StatItem label="Sudah dibayar" value={stat(paid)} tone="success" />
        <StatItem label="Akan datang" value={stat(upcoming)} />
      </View>

      {cal.isError && !cal.data ? <ErrorBanner title="Kalender gagal dimuat" error={cal.error} onRetry={() => void cal.refetch()} /> : null}

      {view === 'month' ? (
        <>
          {/* M04-3 */}
          {cal.isLoading ? (
            <SkeletonRows variant="blocks" heights={[340]} />
          ) : (
            <CalendarGrid cells={monthGrid(month)} year={year} month={m} today={today} selected={selected} dotsByDay={dotsByDay} onSelect={setPicked} />
          )}
          {/* M04-4 */}
          <CategoryLegend categories={categoriesPresent} />
          {cal.isSuccess && items.length > 0 && selected ? (
            <MandateListCard title={longDateLabel(`${month}-${String(selected).padStart(2, '0')}`)} rows={dayRows} onPress={openDetail} emptyText="Tidak ada tagihan di tanggal ini." />
          ) : null}
        </>
      ) : cal.isLoading ? (
        <SkeletonRows variant="blocks" heights={[180]} />
      ) : (
        /* M04-5 */
        <WeekAgendaList groups={weekGroups} onPress={openDetail} />
      )}

      {/* M04-6 */}
      {isEmpty ? (
        <EmptyState
          icon="calendar"
          title={hasAnyMandate ? 'Tidak ada tagihan bulan ini' : 'Belum ada tagihan rutin'}
          message={hasAnyMandate ? 'Tagihan bulan lain bisa dilihat dengan panah di atas.' : 'Daftarkan langganan atau tagihan pertamamu. Semua jadwal terkumpul di satu kalender dan didebet otomatis dari rekening wondr.'}
        />
      ) : null}
    </ScreenTemplate>
  );
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, mo, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, mo - 1, d + deltaDays)).toISOString().slice(0, 10);
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', gap: 8 },
});
