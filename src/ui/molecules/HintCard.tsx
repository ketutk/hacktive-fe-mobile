import { StyleSheet } from 'react-native';
import { palette, space } from '../../theme';
import { Card } from '../atoms/Card';
import { Icon, type IconName } from '../atoms/Icon';
import { Text } from '../atoms/Text';

export interface HintCardProps {
  /** Teks petunjuk (satu paragraf pendek). */
  children: string;
  icon?: IconName;
}

/**
 * Molecule · kartu petunjuk berbayang: ikon abu-abu + teks, mis. cara mengisi ID pelanggan di form aktivasi.
 * Beda dengan `InlineHint` (tanpa kartu, caption) dan `InfoCard` (ikon bulat + judul).
 */
export function HintCard({ children, icon = 'info' }: HintCardProps) {
  return (
    <Card elevated style={styles.card}>
      <Icon name={icon} size={20} color={palette.gray600} />
      <Text variant="bodySm" style={styles.text}>
        {children}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: space[4], flexDirection: 'row', gap: space[3], alignItems: 'flex-start' },
  text: { flex: 1 },
});
