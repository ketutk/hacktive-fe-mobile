import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { fontFamily, radius, statusTones, type StatusTone } from '../../theme';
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

const styles = StyleSheet.create({
  status: { height: 24, paddingHorizontal: 10, borderRadius: radius.pill, justifyContent: 'center', alignSelf: 'flex-start' },
  statusText: { fontFamily: fontFamily.bold },
});
