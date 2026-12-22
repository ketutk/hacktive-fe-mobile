import { StyleSheet, View } from 'react-native';
import { palette } from '../../theme';
import { Card } from '../atoms/Card';
import { StatusChip } from '../atoms/StatusChip';
import { Icon, type IconName } from '../atoms/Icon';
import { Text } from '../atoms/Text';

export interface InfoCardProps {
  icon: IconName;
  title: string;
  message: string;
  /** `white` (bawaan): kartu putih berbayang. `teal`: kartu teal untuk teaser fitur. */
  tone?: 'white' | 'teal';
  /** Chip netral di kanan, mis. "Segera hadir". */
  badge?: string;
}

/**
 * Molecule · kartu informasi satu baris: ikon bulat + judul + keterangan (+ chip).
 * Menggantikan dua blok yang sama bentuknya di dashboard (info biometrik dan teaser Bill Pocket).
 */
export function InfoCard({ icon, title, message, tone = 'white', badge }: InfoCardProps) {
  const teal = tone === 'teal';
  return (
    <Card tone={teal ? 'teal' : 'white'} elevated={!teal} style={styles.card}>
      <View style={[styles.icon, teal && styles.iconOnTeal]}>
        <Icon name={icon} size={22} color={palette.teal700} />
      </View>
      <View style={styles.body}>
        <Text variant="title">{title}</Text>
        <Text variant="bodySm" color={teal ? palette.gray800 : palette.gray600}>
          {message}
        </Text>
      </View>
      {badge ? <StatusChip label={badge} tone="neutral" /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: palette.teal100, alignItems: 'center', justifyContent: 'center' },
  iconOnTeal: { backgroundColor: palette.white },
  body: { flex: 1 },
});
