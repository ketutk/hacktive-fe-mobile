import { StyleSheet, View } from 'react-native';
import { palette } from '../../../theme';
import { MandateListCard, type MandateRowItem } from '../../molecules/subsync/MandateListCard';
import { Text } from '../../atoms/Text';

export interface WeekAgendaGroup {
  key: string;
  /** Rentang minggu, mis. "21 DES – 27 DES". */
  label: string;
  rows: MandateRowItem[];
}

export interface WeekAgendaListProps {
  groups: WeekAgendaGroup[];
  onPress: (mandateId: number) => void;
}

/**
 * Organism · tampilan "Daftar" kalender (M04-5): tagihan dikelompokkan per minggu.
 * Dirender di dalam ScrollView layar (bukan FlatList) karena jumlah grup per bulan kecil (≤ 6)
 * dan berbagi scroll dengan strip ringkasan di atasnya.
 */
export function WeekAgendaList({ groups, onPress }: WeekAgendaListProps) {
  return (
    <View style={styles.list}>
      {groups.map((g) => (
        <View key={g.key} style={styles.group}>
          <Text variant="overline" color={palette.gray600} accessibilityRole="header">
            {g.label}
          </Text>
          <MandateListCard rows={g.rows} onPress={onPress} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 16 },
  group: { gap: 8 },
});
