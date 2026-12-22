import { StyleSheet, View } from 'react-native';
import { fontFamily, palette, radius } from '../../theme';
import { Text } from './Text';

/** Chip tanggal pada hero (pill, bawaan lime-300). `compact` untuk hero bergambar yang ruang teksnya sempit. */
export function DateChip({ label, color = palette.lime300, compact = false }: { label: string; color?: string; compact?: boolean }) {
  return (
    <View style={[styles.date, compact && styles.compact, { backgroundColor: color }]}>
      <Text variant={compact ? 'label' : 'body'} maxFontSizeMultiplier={compact ? 1.3 : undefined} color={palette.gray900} style={styles.text}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  date: { borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 16, alignSelf: 'flex-start' },
  compact: { paddingVertical: 7, paddingHorizontal: 12 },
  text: { fontFamily: fontFamily.semibold },
});
