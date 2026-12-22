import { StyleSheet, View } from 'react-native';
import { palette, space } from '../../theme';
import { Text } from '../atoms/Text';

export interface TimelineItemProps {
  /** Warna titik penanda; merah = gagal, abu = menunggu. */
  dotColor: string;
  title: string;
  /** Waktu dan keterangan singkat di bawah judul. */
  subtitle: string;
}

/** Molecule · satu langkah linimasa status pendebetan (titik warna + judul + keterangan). */
export function TimelineItem({ dotColor, title, subtitle }: TimelineItemProps) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`${title}. ${subtitle}`}>
      <View style={[styles.dot, { backgroundColor: dotColor }]} />
      <View style={styles.body}>
        <Text variant="title">{title}</Text>
        <Text variant="caption" color={palette.gray600}>
          {subtitle}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  dot: { width: 14, height: 14, borderRadius: 7 },
  body: { flex: 1 },
});
