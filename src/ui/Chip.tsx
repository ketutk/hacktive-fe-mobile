import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { palette, radius, statusTones, type StatusTone } from '../theme';
import { Text } from './Text';

/** Chip status (Design System §4.7): pill 24px, latar lembut + teks semantik. */
export function StatusChip({ label, tone = 'neutral', style }: { label: string; tone?: StatusTone; style?: StyleProp<ViewStyle> }) {
  const t = statusTones[tone];
  return (
    <View style={[styles.status, { backgroundColor: t.bg }, style]}>
      <Text variant="caption" color={t.fg} style={styles.statusText}>
        {label}
      </Text>
    </View>
  );
}

/** Chip tanggal pada hero (pill lime-300). */
export function DateChip({ label }: { label: string }) {
  return (
    <View style={styles.date}>
      <Text variant="body" color={palette.gray900} style={{ fontFamily: 'PlusJakartaSans_600SemiBold' }}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  status: { height: 24, paddingHorizontal: 10, borderRadius: radius.pill, justifyContent: 'center', alignSelf: 'flex-start' },
  statusText: { fontFamily: 'PlusJakartaSans_700Bold' },
  date: { backgroundColor: palette.lime300, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 16, alignSelf: 'flex-start' },
});
