import { StyleSheet, View } from 'react-native';
import { palette, space } from '../../theme';

export interface PagerDotsProps {
  count: number;
  /** Indeks aktif (0-based). */
  index: number;
}

/** Molecule · indikator halaman carousel (titik). Hanya tampilan; dibaca pembaca layar sebagai "Banner x dari n". */
export function PagerDots({ count, index }: PagerDotsProps) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`Banner ${index + 1} dari ${count}`}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.dot, i === index && styles.active]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: space[2] },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: palette.gray300 },
  active: { backgroundColor: palette.gray900 },
});
