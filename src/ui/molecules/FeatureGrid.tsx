import { StyleSheet, View } from 'react-native';
import type { IconName } from '../atoms/Icon';
import { Tile } from './Tile';

export interface FeatureGridItem {
  key: string;
  icon: IconName;
  label: string;
  color: string;
  badge?: string;
  outlined?: boolean;
}

export interface FeatureGridProps {
  items: FeatureGridItem[];
  onPress: (key: string) => void;
  /** Jumlah kolom. Bawaan 4. */
  columns?: number;
}

/** Molecule · kisi pintasan fitur (Tile) di beranda. */
export function FeatureGrid({ items, onPress, columns = 4 }: FeatureGridProps) {
  const width = `${100 / columns}%` as const;
  return (
    <View style={styles.grid}>
      {items.map((f) => (
        <View key={f.key} style={[styles.cell, { width }]}>
          <Tile icon={f.icon} label={f.label} color={f.color} badge={f.badge} outlined={f.outlined} onPress={() => onPress(f.key)} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 },
  cell: { alignItems: 'center' },
});
