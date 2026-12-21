import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Decimal } from 'decimal.js';
import { groupByWeek, longDateLabel, mandateChip, monthGrid, shortDateLabel, todayKey, type CalendarItem } from '../../../src/features/subsync/derive';
import { MandateRow } from '../../../src/ui/molecules/subsync/MandateRow';
import { useCalendar, useMandates, usePreferences } from '../../../src/hooks/queries';
import { useScreenRefresh } from '../../../src/hooks/useScreenRefresh';
import { SCREEN_PADDING, categoryColors, categoryLabels, palette, radius, shadow, type CategoryKey } from '../../../src/theme';
import { AppBar, Button, CalendarGrid, Card, EmptyState, ErrorBanner, Icon, MoneyText, SegmentedTabs, Skeleton, Text, type CalendarDot } from '../../../src/ui';
import { getNow } from '../../../src/utils/clock';
import { diffDays, formatDate, formatMonth, monthKey, parseMonthKey, shiftMonth, toWib } from '../../../src/utils/date';

type View_ = 'month' | 'list';

/** M-04 Kalender Tagihan · Figma 1-283, kosong 16-8034 (M04-1…M04-6). */
export default function CalendarScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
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

  return (
    <View style={styles.screen}>
      <View style={{ paddingTop: insets.top }}>
        <AppBar title="Kalender Tagihan" back={() => router.replace('/subsync')} />
      </View>

      <ScrollView refreshControl={refreshControl} contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING, paddingBottom: 140, gap: 16 }} showsVerticalScrollIndicator={false}>
        {/* M04-1 */}
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Bulan sebelumnya" onPress={() => go(-1)} style={styles.arrow} hitSlop={6}>
            <Icon name="back" size={20} />
          </Pressable>
          {/* Nama bulan tidak boleh menyusut: di iOS (font lebih lebar) "Desember 2026" terpotong jadi "Desem…".
              Yang mengalah adalah pemilih Bulan/Daftar (ScrollView horizontal). */}
          <Text variant="title" style={{ flexShrink: 0, textAlign: 'center' }} numberOfLines={1} accessibilityLiveRegion="polite">
            {formatMonth(month)}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Bulan berikutnya" onPress={() => go(1)} style={styles.arrow} hitSlop={6}>
            <Icon name="next" size={20} />
          </Pressable>
          <View style={{ flex: 1, minWidth: 0 }} />
          <SegmentedTabs<View_>
            size="sm"
            value={view}
            onChange={setView}
            options={[
              { value: 'month', label: 'Bulan' },
              { value: 'list', label: 'Daftar' },
            ]}
          />
        </View>

        {/* M04-2 */}
        <View style={styles.strip}>
          <Stat label="Total bulan ini" value={cal.isLoading ? null : total.toFixed(2)} />
          <Stat label="Sudah dibayar" value={cal.isLoading ? null : paid.toFixed(2)} tone="success" />
          <Stat label="Akan datang" value={cal.isLoading ? null : upcoming.toFixed(2)} />
        </View>

        {cal.isError ? (
          <ErrorBanner title="Kalender gagal dimuat" error={cal.error} onRetry={() => void cal.refetch()} />
        ) : null}

        {view === 'month' ? (
          <>
            {/* M04-3 */}
            {cal.isLoading ? (
              <Skeleton height={340} rounded={radius.card} />
            ) : (
              <CalendarGrid cells={monthGrid(month)} year={year} month={m} today={today} selected={selected} dotsByDay={dotsByDay} onSelect={setPicked} />
            )}

            {/* M04-4 */}
            {categoriesPresent.length ? (
              <View style={styles.legend}>
                {categoriesPresent.map((c) => (
                  <View key={c} style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: categoryColors[c] }]} />
                    <Text variant="caption" color={palette.gray800}>
                      {categoryLabels[c]}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {cal.isSuccess && items.length > 0 && selected ? (
              <Card elevated>
                <Text variant="label" color={palette.gray600} style={{ marginBottom: 4 }}>
                  {longDateLabel(`${month}-${String(selected).padStart(2, '0')}`)}
                </Text>
                {selectedItems.length === 0 ? (
                  <Text variant="body" color={palette.gray600} style={{ paddingVertical: 12 }}>
                    Tidak ada tagihan di tanggal ini.
                  </Text>
                ) : (
                  selectedItems.map((i, idx) => (
                    <MandateRow
                      key={i.mandateId}
                      category={i.category}
                      billerCode={i.billerCode}
                      name={i.displayName}
                      subtitle={detailSubtitle(i)}
                      subtitleLines={3}
                      amount={i.estimatedAmount}
                      approx={i.billingNature === 'DYNAMIC'}
                      divider={idx < selectedItems.length - 1}
                      chip={mandateChip(i)}
                      onPress={() => openDetail(i.mandateId)}
                    />
                  ))
                )}
              </Card>
            ) : null}
          </>
        ) : (
          /* M04-5 Daftar */
          <View style={{ gap: 16 }}>
            {cal.isLoading ? (
              <Skeleton height={180} rounded={radius.card} />
            ) : (
              groupByWeek(items).map((g) => (
                <View key={g.key} style={{ gap: 8 }}>
                  <Text variant="overline" color={palette.gray600}>
                    {g.label}
                  </Text>
                  <Card elevated style={{ paddingVertical: 4 }}>
                    {g.items.map((i, idx) => (
                      <MandateRow
                        key={i.mandateId}
                        category={i.category}
                        billerCode={i.billerCode}
                        name={i.displayName}
                        subtitle={shortDateLabel(i.effectiveDueDate)}
                        amount={i.estimatedAmount}
                        approx={i.billingNature === 'DYNAMIC'}
                        divider={idx < g.items.length - 1}
                        chip={mandateChip(i)}
                        onPress={() => openDetail(i.mandateId)}
                      />
                    ))}
                  </Card>
                </View>
              ))
            )}
          </View>
        )}

        {/* M04-6 Kosong */}
        {cal.isSuccess && items.length === 0 ? (
          <EmptyState
            icon="calendar"
            title={hasAnyMandate ? 'Tidak ada tagihan bulan ini' : 'Belum ada tagihan rutin'}
            message={hasAnyMandate ? 'Tagihan bulan lain bisa dilihat dengan panah di atas.' : 'Daftarkan langganan atau tagihan pertamamu. Semua jadwal terkumpul di satu kalender dan didebet otomatis dari rekening wondr.'}
          />
        ) : null}
      </ScrollView>

      {cal.isSuccess && items.length === 0 && !hasAnyMandate ? (
        <View style={styles.sticky} pointerEvents="box-none">
          <View style={[shadow.fab, { borderRadius: radius.pill }]}>
            <Button label="Tambah Langganan Pertama" icon="plus" onPress={() => router.push('/subsync/catalog')} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function Stat({ label, value, tone }: { label: string; value: string | null; tone?: 'success' }) {
  return (
    <View style={[styles.stat, tone === 'success' && { backgroundColor: palette.successBg }]}>
      <Text variant="caption" color={tone === 'success' ? palette.success : palette.gray600} numberOfLines={1}>
        {label}
      </Text>
      {value === null ? <Skeleton width={70} height={16} /> : <MoneyText amount={value} variant="label" color={tone === 'success' ? palette.success : palette.gray900} style={{ fontSize: 14, lineHeight: 18, fontFamily: 'PlusJakartaSans_700Bold' }} numberOfLines={1} />}
    </View>
  );
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, mo, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, mo - 1, d + deltaDays)).toISOString().slice(0, 10);
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.gray25 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 0 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  strip: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, backgroundColor: palette.white, borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: 8, alignItems: 'center', gap: 2, ...shadow.xs },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  sticky: { position: 'absolute', left: SCREEN_PADDING, right: SCREEN_PADDING, bottom: 16 },
});
