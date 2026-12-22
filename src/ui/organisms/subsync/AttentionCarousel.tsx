import { FlatList, StyleSheet, View } from 'react-native';
import { paymentFailed, type CalendarItem, type LowFundsAlert } from '../../../features/subsync/derive';
import { formatDate } from '../../../utils/date';
import { formatPercent, formatRp } from '../../../utils/money';
import { AlertCard, type AlertAction, type AlertKind } from '../../molecules/subsync/AlertCard';
import { SectionHeader } from '../../molecules/SectionHeader';
import { useScreenLayout } from '../../layout/ScreenLayoutContext';

export interface AttentionCarouselProps {
  /** Peringatan saldo kurang (hasil `lowFundsAlerts`). */
  lowFunds: LowFundsAlert[];
  /** Item kalender yang `needsAttention` (tarif naik, debet gagal/dicoba ulang). */
  items: CalendarItem[];
  onTopUp: () => void;
  onCheck: (mandateId: number) => void;
  onPause: (item: CalendarItem) => void;
  onReceipt: (transactionId: number) => void;
}

interface CardSpec {
  key: string;
  kind: AlertKind;
  title: string;
  subtitle: string;
  actions: AlertAction[];
}

/**
 * Organism · carousel "Perlu dicek" (M03-3): menerjemahkan data kalender menjadi kartu Smart Alert
 * beserta aksinya. Tidak mengambil data sendiri; aksi diteruskan ke layar lewat callback.
 * Tidak dirender bila tidak ada yang perlu dicek.
 */
export function AttentionCarousel({ lowFunds, items, onTopUp, onCheck, onPause, onReceipt }: AttentionCarouselProps) {
  const { horizontal } = useScreenLayout();
  const cards: CardSpec[] = [
    ...lowFunds.map<CardSpec>((a) => ({
      key: `low-${a.mandateId}-${a.dueDate}`,
      kind: 'lowFunds',
      title: `Saldo kurang ${formatRp(a.shortfall)} untuk ${a.name} ${formatDate(a.dueDate, { withYear: false })}`,
      subtitle: `Tagihan ${formatRp(a.total)} · isi saldo sebelum tanggal debet`,
      actions: [
        { label: 'Top up / Transfer', primary: true, onPress: onTopUp },
        { label: 'Cek', onPress: () => onCheck(a.mandateId) },
      ],
    })),
    ...items.flatMap((i) => {
      const out: CardSpec[] = [];
      if (i.priceHike?.detected) {
        out.push({
          key: `hike-${i.mandateId}`,
          kind: 'priceHike',
          title: `${i.displayName} naik ${formatPercent(i.priceHike.increasePercent)}`,
          subtitle: `${formatRp(i.priceHike.previousAmount)} → ${formatRp(i.priceHike.currentAmount)} mulai ${formatDate(i.effectiveDueDate, { withYear: false })}`,
          actions: [
            { label: 'Cek', primary: true, onPress: () => onCheck(i.mandateId) },
            { label: 'Jeda', onPress: () => onPause(i) },
          ],
        });
      }
      if (paymentFailed(i)) {
        const retrying = i.paymentStatus === 'RETRY_QUEUE';
        const txId = i.transactionId;
        out.push({
          key: `failed-${i.mandateId}`,
          kind: 'failed',
          title: retrying ? `Debet ${i.displayName} sedang dicoba ulang` : `Debet ${i.displayName} gagal`,
          subtitle: `Tagihan ${formatRp(i.estimatedTotal)} · ${retrying ? 'dicoba ulang otomatis pukul 05.30 WIB' : 'belum terbayar bulan ini'}`,
          actions: [{ label: 'Cek', primary: true, onPress: () => onCheck(i.mandateId) }, ...(txId ? [{ label: 'Lihat struk', onPress: () => onReceipt(txId) }] : [])],
        });
      }
      return out;
    }),
  ];

  if (!cards.length) return null;
  return (
    <View style={styles.section}>
      <SectionHeader title="Perlu dicek" />
      {/* Carousel keluar dari padding layar (bleed) agar kartu bisa digeser sampai tepi. */}
      <FlatList
        horizontal
        data={cards}
        keyExtractor={(c) => c.key}
        renderItem={({ item: c }) => <AlertCard kind={c.kind} title={c.title} subtitle={c.subtitle} actions={c.actions} />}
        ItemSeparatorComponent={Gap}
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -horizontal }}
        contentContainerStyle={{ paddingHorizontal: horizontal }}
      />
    </View>
  );
}

function Gap() {
  return <View style={styles.gap} />;
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  gap: { width: 12 },
});
