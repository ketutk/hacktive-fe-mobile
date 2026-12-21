import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import { Decimal } from 'decimal.js';
import type { CalendarView } from '../../../data/types';
import { gradients, palette, radius } from '../../../theme';
import { Icon } from '../../Icon';
import { MoneyText } from '../../domain/MoneyText';
import { Skeleton } from '../../Feedback';
import { Text } from '../../Text';
import { MONTHS_ID, parseMonthKey, shiftMonth } from '../../../utils/date';
import { formatAccountType } from '../../../utils/format';
import { formatRp } from '../../../utils/money';
import { maskAccount } from '../../../features/subsync/derive';

/** Kartu ringkasan gradien M-03: estimasi bulan ini, delta, progres dibayar, sumber dana. */
export function SummaryCard({ data, loading }: { data?: CalendarView; loading?: boolean }) {
  const key = data?.month;
  const monthName = key ? MONTHS_ID[parseMonthKey(key).month - 1] : '';
  const prevName = key ? MONTHS_ID[parseMonthKey(shiftMonth(key, -1)).month - 1] : '';
  const total = new Decimal(data?.totalEstimatedWithFees ?? 0);
  const paid = new Decimal(data?.totalPaid ?? 0);
  const percent = data?.paidPercent ?? (total.gt(0) ? Math.round(paid.div(total).times(100).toNumber()) : 0);
  // be-spec/BE-08.md: tanpa riwayat bulan lalu ("0.00") baris delta disembunyikan; tanpa BE-08, progres dibayar disembunyikan.
  const hasPrevious = !!data?.previousMonthTotal && !new Decimal(data.previousMonthTotal).isZero();
  const delta = hasPrevious && data?.deltaFromPreviousMonth ? new Decimal(data.deltaFromPreviousMonth) : null;
  const hasPaid = data?.totalPaid !== undefined;
  const funding = data?.fundingSummary;

  const deltaText = delta === null ? null : delta.isZero() ? `sama seperti ${prevName}` : `${formatRp(delta, { sign: true })} dari ${prevName}`;

  return (
    <LinearGradient {...gradients.account} style={styles.card}>
      <View style={styles.circle} />
      <Text variant="bodySm">{loading ? 'Estimasi tagihan bulan ini' : `Estimasi tagihan ${monthName}`}</Text>
      {loading ? (
        <>
          <Skeleton width={190} height={36} style={{ marginTop: 6 }} />
          <Skeleton width={230} height={14} style={{ marginTop: 10 }} />
        </>
      ) : (
        <>
          <MoneyText amount={total.toFixed(2)} variant="display" style={{ marginTop: 2 }} />
          <Text variant="label" style={{ marginTop: 4 }}>
            {data?.activeCount ? `${data.activeCount} langganan aktif${deltaText ? ` · ${deltaText}` : ''}` : 'Belum ada langganan aktif'}
          </Text>
          {data?.activeCount && hasPaid ? (
            <>
              <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: percent }}>
                <View style={[styles.fill, { width: `${Math.max(0, Math.min(100, percent))}%` }]} />
              </View>
              <Text variant="caption" color={palette.gray900} style={{ marginTop: 8 }}>
                Sudah dibayar {formatRp(paid)} dari {formatRp(total)} ({percent}%)
              </Text>
            </>
          ) : null}
          {funding ? (
            <View style={styles.funding}>
              <Text variant="caption" color={palette.gray900} numberOfLines={1} style={{ flexShrink: 1, fontFamily: 'PlusJakartaSans_600SemiBold' }}>
                {formatAccountType(funding.accountType).replace(/^BNI /, '')} {maskAccount(funding.accountNumber)} · {formatRp(funding.balance)}
              </Text>
              <View style={styles.status}>
                <Icon name={funding.isSufficient ? 'checkCircle' : 'alertCircle'} size={16} color={funding.isSufficient ? palette.success : palette.dangerStrong} />
                <Text variant="caption" color={funding.isSufficient ? palette.success : palette.dangerStrong} style={{ fontFamily: 'PlusJakartaSans_700Bold' }}>
                  {funding.isSufficient ? 'Cukup' : `Kurang ${formatRp(funding.shortfall)}`}
                </Text>
              </View>
            </View>
          ) : null}
        </>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, padding: 20, overflow: 'hidden' },
  circle: { position: 'absolute', right: -60, top: -50, width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.15)' },
  track: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.45)', marginTop: 14, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: palette.brandInk },
  funding: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 14, backgroundColor: 'rgba(255,255,255,0.65)', borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 12 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
