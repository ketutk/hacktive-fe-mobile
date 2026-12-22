import { StyleSheet, View } from 'react-native';
import { palette, space } from '../../../theme';
import { Card } from '../../atoms/Card';
import { Text } from '../../atoms/Text';
import { KeyValueRow } from '../KeyValueRow';

export interface ShortfallCardProps {
  /** Mis. "Saldo Taplus Muda ••4321". */
  balanceLabel: string;
  balance: string;
  /** Mis. "Tagihan Spotify Premium". */
  billLabel: string;
  bill: string;
  shortfall: string;
  /** Persentase saldo terhadap tagihan (0–100) untuk bilah. */
  coveredPercent: number;
}

/** Molecule · perbandingan saldo vs tagihan saat debet gagal karena saldo kurang (M-16, Figma 17-18536). */
export function ShortfallCard({ balanceLabel, balance, billLabel, bill, shortfall, coveredPercent }: ShortfallCardProps) {
  const pct = Math.max(0, Math.min(100, coveredPercent));
  return (
    <Card elevated style={styles.card}>
      <KeyValueRow label={balanceLabel} value={balance} labelSize="caption" truncate="label" tabular />
      <KeyValueRow label={billLabel} value={bill} labelSize="caption" truncate="label" tabular />
      <View style={styles.bar} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}>
        <View style={[styles.fill, { width: `${pct}%` }]} />
      </View>
      <View style={styles.sep} />
      <View style={styles.row}>
        <Text variant="title">Kekurangan</Text>
        <Text variant="title" color={palette.dangerStrong}>
          {shortfall}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: space[4], gap: space[2] },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2] },
  sep: { height: 1, backgroundColor: palette.gray200, marginVertical: space[1] },
  bar: { height: 8, borderRadius: 4, backgroundColor: palette.gray50, overflow: 'hidden', marginTop: space[1] },
  fill: { height: 8, borderRadius: 4, backgroundColor: palette.dangerStrong },
});
