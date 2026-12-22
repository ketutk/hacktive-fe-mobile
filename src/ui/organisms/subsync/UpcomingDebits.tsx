import { StyleSheet, View } from 'react-native';
import { palette, radius } from '../../../theme';
import { Skeleton } from '../../atoms/Skeleton';
import { MandateListCard, type MandateRowItem } from '../../molecules/subsync/MandateListCard';
import { Text } from '../../atoms/Text';

export interface UpcomingDebitsProps {
  rows: MandateRowItem[];
  loading: boolean;
  onPress: (mandateId: number) => void;
  /** Keterangan jendela waktu di kanan judul. */
  windowLabel?: string;
}

/**
 * Organism · seksi "Segera didebet" (M03-4): judul + kartu baris mandat.
 * Loading → skeleton; kosong → tidak dirender (seksi memang opsional di desain).
 */
export function UpcomingDebits({ rows, loading, onPress, windowLabel = '7 hari ke depan' }: UpcomingDebitsProps) {
  if (loading) return <Skeleton height={150} rounded={radius.card} />;
  if (!rows.length) return null;
  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text variant="h3" accessibilityRole="header">
          Segera didebet
        </Text>
        <Text variant="caption" color={palette.gray600}>
          {windowLabel}
        </Text>
      </View>
      <MandateListCard rows={rows} onPress={onPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
});
