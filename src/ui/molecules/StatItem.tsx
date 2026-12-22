import { StyleSheet, View } from 'react-native';
import { fontFamily, palette, radius, shadow } from '../../theme';
import { MoneyText } from '../atoms/MoneyText';
import { Skeleton } from '../atoms/Skeleton';
import { Text } from '../atoms/Text';

export interface StatItemProps {
  label: string;
  /** Nominal desimal (string). `null` = masih memuat, tampil skeleton. */
  value: string | null;
  /** `success`: latar hijau muda untuk nominal yang sudah dibayar. */
  tone?: 'default' | 'success';
}

/** Molecule · kotak statistik nominal (strip ringkasan kalender: total, dibayar, akan datang). */
export function StatItem({ label, value, tone = 'default' }: StatItemProps) {
  const success = tone === 'success';
  const color = success ? palette.success : palette.gray900;
  return (
    <View style={[styles.stat, success && styles.success]} accessible accessibilityLabel={value === null ? `${label}, memuat` : undefined}>
      <Text variant="caption" color={success ? palette.success : palette.gray600} numberOfLines={1}>
        {label}
      </Text>
      {value === null ? <Skeleton width={70} height={16} /> : <MoneyText amount={value} variant="label" color={color} style={styles.value} numberOfLines={1} />}
    </View>
  );
}

const styles = StyleSheet.create({
  stat: { flex: 1, backgroundColor: palette.white, borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: 8, alignItems: 'center', gap: 2, ...shadow.xs },
  success: { backgroundColor: palette.successBg },
  value: { fontSize: 14, lineHeight: 18, fontFamily: fontFamily.bold },
});
