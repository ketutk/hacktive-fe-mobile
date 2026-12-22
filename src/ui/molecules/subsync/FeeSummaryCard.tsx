import { StyleSheet, View } from 'react-native';
import { palette, space } from '../../../theme';
import { Card } from '../../atoms/Card';
import { KeyValueRow } from '../KeyValueRow';

export interface FeeSummaryCardProps {
  /** Semua nilai sudah terformat (termasuk awalan "±" untuk tagihan dinamis). */
  amount: string;
  fee: string;
  total: string;
  totalLabel?: string;
}

/** Molecule · rincian nominal + biaya admin + total per bulan sebelum verifikasi mandat. */
export function FeeSummaryCard({ amount, fee, total, totalLabel = 'Total per bulan' }: FeeSummaryCardProps) {
  return (
    <Card elevated style={styles.card}>
      <KeyValueRow label="Nominal" value={amount} emphasis="none" tabular />
      <KeyValueRow label="Biaya admin" value={fee} emphasis="none" tabular />
      <View style={styles.sep} />
      <KeyValueRow label={totalLabel} value={total} emphasis="title" tabular />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: space[4], gap: 10 },
  sep: { height: 1, backgroundColor: palette.gray200 },
});
