import { Pressable, StyleSheet, View } from 'react-native';
import { failureLabel, txChip, txDateTime } from '../../../features/subsync/history';
import type { RecentTx } from '../../../features/subsync/mandate-detail';
import { palette, space, statusTones } from '../../../theme';
import { formatDate } from '../../../utils/date';
import { formatRp } from '../../../utils/money';
import { Button } from '../../atoms/Button';
import { Card } from '../../atoms/Card';
import { StatusChip } from '../../atoms/StatusChip';
import { ListItem } from '../../molecules/ListItem';
import { Text } from '../../atoms/Text';
import { TimelineItem } from '../../molecules/TimelineItem';

export interface PaymentHistorySectionProps {
  /** Transaksi terbaru, terbaru di depan (maks. 3 yang ditampilkan). */
  transactions: RecentTx[];
  /** Mode gagal (M-16): judul "Status pendebetan" dan linimasa, bukan daftar. */
  failing: boolean;
  /** Transaksi gagal sedang antre dicoba ulang. */
  queued: boolean;
  /** Label rekening sumber, mis. "Taplus Muda ••4321". */
  accountLabel: string;
  /** Kalimat kosong: "Debet pertama 25 Des 2026." bila mandat aktif. */
  firstDebitText?: string;
  onSeeAll: () => void;
  onOpenReceipt: (transactionId: number) => void;
}

/**
 * Organism · bagian "Riwayat pembayaran" / "Status pendebetan" di Detail Langganan.
 * Tiga keadaan: kosong, linimasa gagal (+ tombol struk), daftar 3 transaksi terakhir.
 */
export function PaymentHistorySection({ transactions, failing, queued, accountLabel, firstDebitText, onSeeAll, onOpenReceipt }: PaymentHistorySectionProps) {
  const last = transactions[0];
  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <Text variant="title">{failing ? 'Status pendebetan' : 'Riwayat pembayaran'}</Text>
        {transactions.length > 0 ? (
          <Pressable accessibilityRole="button" hitSlop={14} onPress={onSeeAll}>
            <Text variant="label" color={statusTones.warning.fg}>
              Lihat semua
            </Text>
          </Pressable>
        ) : null}
      </View>

      {!last ? (
        <Card style={styles.empty}>
          <Text variant="bodySm" color={palette.gray600}>
            Belum ada pembayaran.{firstDebitText ? ` ${firstDebitText}` : ''}
          </Text>
        </Card>
      ) : failing ? (
        <Card elevated style={styles.timeline}>
          <TimelineItem dotColor={palette.dangerStrong} title="Autodebet gagal" subtitle={`${txDateTime(last.executedAt)}${last.failureReason || last.failureCode ? ` · ${failureLabel(last)}` : ''}`} />
          {queued ? <TimelineItem dotColor={palette.gray300} title="Menunggu percobaan ulang" subtitle="Dicoba ulang otomatis pukul 05.30 WIB · hasilnya dikabari lewat notifikasi" /> : null}
        </Card>
      ) : (
        <Card elevated style={styles.list}>
          {transactions.slice(0, 3).map((t, i, arr) => {
            const chip = txChip(t);
            return (
              <ListItem
                key={t.transactionId}
                divider={i < arr.length - 1}
                title={formatDate(t.executedAt)}
                subtitle={accountLabel}
                right={
                  <Text variant="title" style={styles.tabular}>
                    {formatRp(t.totalDebited)}
                  </Text>
                }
                rightSub={<StatusChip label={chip.label} tone={chip.tone} />}
                onPress={() => onOpenReceipt(t.transactionId)}
              />
            );
          })}
        </Card>
      )}

      {failing && last ? <Button label="Lihat struk" variant="outline" size="M" onPress={() => onOpenReceipt(last.transactionId)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space[3] },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2] },
  empty: { padding: space[4] },
  timeline: { padding: space[4], gap: space[4] },
  list: { paddingHorizontal: space[4] },
  tabular: { fontVariant: ['tabular-nums'] },
});
