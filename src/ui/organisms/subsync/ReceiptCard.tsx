import type { ComponentRef, Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import type { TransactionDTO } from '../../../api/transactions.api';
import type { ReceiptContent } from '../../../services/receipt-share';
import { palette, radius, shadow, space } from '../../../theme';
import { Icon } from '../../atoms/Icon';
import { Text } from '../../atoms/Text';
import { WondrLogo } from '../../atoms/WondrLogo';
import { KeyValueRow } from '../../molecules/KeyValueRow';

/** Baris yang diberi garis pemisah di atasnya dan gaya total. */
const TOTAL_LABEL = 'Total debet';

export interface ReceiptCardProps {
  /** Isi struk yang sama dengan yang dibagikan/diunduh (satu sumber, lihat `services/receipt-share`). */
  content: ReceiptContent;
  status: TransactionDTO['status'];
  /** Warna judul status (dari `receiptHeadline().tone`). */
  headlineColor: string;
  /** Ref ke View kartu untuk tangkapan gambar ("Simpan gambar"). */
  ref?: Ref<ComponentRef<typeof View>>;
}

/**
 * Organism · kartu Bukti Transaksi (M-12, Figma 17-16698 berhasil / 17-17625 gagal).
 * Presentasi murni; `collapsable={false}` wajib agar view bisa ditangkap sebagai gambar di Android.
 */
export function ReceiptCard({ content, status, headlineColor, ref }: ReceiptCardProps) {
  const ok = status === 'SUCCESS';
  const failed = status === 'FAILED';
  return (
    <View ref={ref} collapsable={false} style={styles.card}>
      <View style={styles.center}>
        <WondrLogo />
      </View>
      <View style={[styles.badge, { backgroundColor: ok ? palette.successBg : failed ? palette.danger : palette.warningBg }]}>
        <Icon name={ok ? 'check' : failed ? 'close' : 'clock'} size={28} color={ok ? palette.success : failed ? palette.white : palette.warning} strokeWidth={2.5} />
      </View>
      <Text variant="label" color={headlineColor} align="center" style={styles.headline}>
        {content.headline}
      </Text>
      {content.amount ? (
        <Text variant="display" align="center" style={styles.tabular}>
          {content.amount}
        </Text>
      ) : null}
      <Text variant="bodySm" color={palette.gray600} align="center">
        {content.subtitle}
      </Text>
      <View style={styles.dashed} />
      <View style={styles.lines}>
        {content.lines.map((l) => {
          const total = l.label === TOTAL_LABEL;
          return (
            <View key={l.label}>
              {total ? <View style={styles.sep} /> : null}
              <KeyValueRow label={l.label} value={l.value} emphasis={total ? 'total' : 'bold'} truncate="none" tabular />
            </View>
          );
        })}
      </View>
      <Text variant="caption" color={palette.gray600} style={styles.footer}>
        {content.footer}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: palette.white, borderRadius: radius.card, padding: 20, gap: space[3], ...shadow.card },
  center: { alignItems: 'center' },
  badge: { width: 56, height: 56, borderRadius: 28, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  headline: { fontSize: 14, lineHeight: 20 },
  tabular: { fontVariant: ['tabular-nums'] },
  dashed: { height: 1, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: palette.gray300, marginVertical: space[1] },
  lines: { gap: space[3] },
  sep: { height: 1, backgroundColor: palette.gray200, marginBottom: space[3] },
  footer: { marginTop: space[1] },
});
