import { StyleSheet, View } from 'react-native';
import { palette, space } from '../../../theme';
import { Card } from '../../atoms/Card';
import { StatusChip } from '../../atoms/StatusChip';
import { Text } from '../../atoms/Text';
import { KeyValueRow } from '../KeyValueRow';

export interface InquiryResultCardProps {
  customerName: string;
  billerName: string;
  /** Nominal terformat; awalan "±" untuk tagihan dinamis sudah disertakan layar. */
  amount: string;
  /** `true` → label "Estimasi nominal" dan catatan nominal resmi menjelang jatuh tempo. */
  dynamic: boolean;
  billingDay: number;
}

/** Molecule · hasil cek tagihan (M-06 langkah 2): nama pelanggan, nominal, tanggal tagih. */
export function InquiryResultCard({ customerName, billerName, amount, dynamic, billingDay }: InquiryResultCardProps) {
  return (
    <Card elevated style={styles.card}>
      <View style={styles.head}>
        <Text variant="caption" color={palette.gray600}>
          Hasil cek tagihan
        </Text>
        <StatusChip label="Ditemukan" tone="success" />
      </View>
      <Text variant="title" style={styles.name}>
        {customerName}
      </Text>
      <Text variant="bodySm" color={palette.gray600}>
        {billerName}
      </Text>
      <View style={styles.rows}>
        <KeyValueRow label={dynamic ? 'Estimasi nominal' : 'Nominal'} value={amount} emphasis="title" tabular />
        <KeyValueRow label="Ditagih" value={`Tiap tgl ${billingDay}`} emphasis="title" tabular />
      </View>
      {dynamic ? (
        <Text variant="caption" color={palette.gray600} style={styles.note}>
          Nominal resmi dikirim biller menjelang jatuh tempo, lalu kami kabari lewat notifikasi.
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: space[4] },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space[2] },
  name: { marginTop: 10 },
  rows: { marginTop: space[3], gap: space[2] },
  note: { marginTop: 10 },
});
