import { StyleSheet, View, type DimensionValue } from 'react-native';
import { radius, space } from '../../theme';
import { Card } from '../atoms/Card';
import { Skeleton } from '../atoms/Skeleton';

export type SkeletonVariant = 'media' | 'notification' | 'blocks';

export interface SkeletonRowsProps {
  /**
   * - `media`: logo kotak 40 + 2 baris teks (riwayat, katalog, daftar langganan)
   * - `notification`: ikon bulat 40 + 3 baris teks (inbox)
   * - `blocks`: kotak setinggi `heights` (formulir/kartu besar)
   */
  variant?: SkeletonVariant;
  /** Jumlah baris untuk `media`/`notification`. */
  count?: number;
  /** Tinggi tiap blok untuk varian `blocks`. */
  heights?: number[];
}

const LINES: Record<'media' | 'notification', DimensionValue[]> = {
  media: ['50%', '70%'],
  notification: ['50%', '100%', '70%'],
};

/** Molecule · placeholder pemuatan yang meniru bentuk konten akhir (menghindari lompatan tata letak). */
export function SkeletonRows({ variant = 'media', count = 3, heights = [140, 220] }: SkeletonRowsProps) {
  if (variant === 'blocks') {
    return (
      <View style={styles.blocks} accessibilityLabel="Memuat" accessibilityRole="progressbar">
        {heights.map((h, i) => (
          <Skeleton key={i} height={h} rounded={radius.card} />
        ))}
      </View>
    );
  }
  const round = variant === 'notification' ? 20 : radius.md;
  return (
    <Card style={styles.card}>
      <View accessibilityLabel="Memuat" accessibilityRole="progressbar" style={variant === 'notification' ? styles.listLoose : styles.list}>
        {Array.from({ length: count }, (_, i) => (
          <View key={i} style={[styles.row, variant === 'media' && styles.center]}>
            <Skeleton width={40} height={40} rounded={round} />
            <View style={styles.lines}>
              {LINES[variant].map((w, j) => (
                <Skeleton key={j} width={w} height={j === 0 ? 16 : 12} />
              ))}
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: space[4] },
  list: { gap: space[4] },
  listLoose: { gap: 18 },
  row: { flexDirection: 'row', gap: space[3] },
  center: { alignItems: 'center' },
  lines: { flex: 1, gap: space[2] },
  blocks: { gap: space[4] },
});
