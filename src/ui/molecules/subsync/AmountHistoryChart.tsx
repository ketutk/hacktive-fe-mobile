import { Decimal } from 'decimal.js';
import { StyleSheet, View } from 'react-native';
import { palette, space } from '../../../theme';
import { MONTHS_ID_SHORT, parseMonthKey } from '../../../utils/date';
import { Card } from '../../atoms/Card';
import { Text } from '../../atoms/Text';

/** "1,79jt" / "350rb" — label ringkas di atas batang. */
function compactRp(amount: string): string {
  const n = new Decimal(amount);
  if (n.gte(1_000_000)) return `${n.div(1_000_000).toDecimalPlaces(2).toString().replace('.', ',')}jt`;
  return `${n.div(1000).round().toString()}rb`;
}

export interface AmountHistoryChartProps {
  /** Titik per bulan (`month` = "YYYY-MM"), urut lama → baru. */
  points: Array<{ month: string; amount: string }>;
  title?: string;
}

/** Molecule · grafik batang mini riwayat nominal tagihan (detail langganan). Kosong → tidak dirender. */
export function AmountHistoryChart({ points, title = 'Riwayat nominal' }: AmountHistoryChartProps) {
  if (points.length === 0) return null;
  const max = Math.max(...points.map((h) => Number(h.amount)), 1);
  return (
    <View style={styles.section}>
      <Text variant="title">{title}</Text>
      <Card elevated style={styles.chart}>
        {points.map((h) => {
          const { month } = parseMonthKey(h.month);
          return (
            <View key={h.month} style={styles.col} accessible accessibilityLabel={`${MONTHS_ID_SHORT[month - 1]}: ${compactRp(h.amount)}`}>
              <Text variant="caption" color={palette.gray600} style={styles.small}>
                {compactRp(h.amount)}
              </Text>
              <View style={[styles.bar, { height: Math.max(8, (Number(h.amount) / max) * 80) }]} />
              <Text variant="caption" color={palette.gray600}>
                {MONTHS_ID_SHORT[month - 1]}
              </Text>
            </View>
          );
        })}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space[3] },
  chart: { padding: space[4], flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space[2], minHeight: 140 },
  col: { flex: 1, alignItems: 'center', gap: 6, justifyContent: 'flex-end' },
  bar: { width: '70%', maxWidth: 28, borderRadius: 6, backgroundColor: palette.teal500 },
  small: { fontSize: 10 },
});
