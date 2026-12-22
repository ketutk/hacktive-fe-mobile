import { StyleSheet, View } from 'react-native';
import { palette } from '../../../theme';
import { FilterChips, type FilterOption } from '../../molecules/FilterChips';
import { SkeletonRows } from '../../molecules/SkeletonRows';
import { MandateListCard, type MandateRowItem } from '../../molecules/subsync/MandateListCard';
import { SectionHeader } from '../../molecules/SectionHeader';
import { Text } from '../../atoms/Text';

export interface SubscriptionListProps<T extends string> {
  rows: MandateRowItem[];
  loading: boolean;
  filters: FilterOption<T>[];
  filter: T;
  onFilterChange: (value: T) => void;
  onPress: (mandateId: number) => void;
  title?: string;
  emptyText?: string;
}

/**
 * Organism · seksi "Langgananmu" (M03-5): judul, filter kategori, lalu 3 keadaan:
 * memuat (skeleton), kosong untuk filter ini (teks), atau kartu baris mandat.
 * Filter dikendalikan layar (controlled) supaya bisa dipakai bersama data lain.
 */
export function SubscriptionList<T extends string>({
  rows,
  loading,
  filters,
  filter,
  onFilterChange,
  onPress,
  title = 'Langgananmu',
  emptyText = 'Tidak ada langganan di kategori ini.',
}: SubscriptionListProps<T>) {
  return (
    <View style={styles.section}>
      <SectionHeader title={title} />
      <FilterChips options={filters} value={filter} onChange={onFilterChange} inset={0} />
      {loading ? (
        <SkeletonRows variant="blocks" heights={[64, 64]} />
      ) : rows.length === 0 ? (
        <Text variant="body" color={palette.gray600} align="center" style={styles.empty}>
          {emptyText}
        </Text>
      ) : (
        <MandateListCard rows={rows} onPress={onPress} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  empty: { paddingVertical: 24 },
});
