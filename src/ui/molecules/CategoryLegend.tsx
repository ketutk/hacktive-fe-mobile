import { StyleSheet, View } from 'react-native';
import { categoryColors, categoryLabels, palette, type CategoryKey } from '../../theme';
import { Text } from '../atoms/Text';

export interface CategoryLegendProps {
  /** Kategori yang muncul di kalender bulan ini. Kosong = tidak dirender. */
  categories: CategoryKey[];
}

/** Molecule · legenda warna titik kategori di bawah kalender. */
export function CategoryLegend({ categories }: CategoryLegendProps) {
  if (!categories.length) return null;
  return (
    <View style={styles.legend}>
      {categories.map((c) => (
        <View key={c} style={styles.item}>
          <View style={[styles.dot, { backgroundColor: categoryColors[c] }]} />
          <Text variant="caption" color={palette.gray800}>
            {categoryLabels[c]}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
