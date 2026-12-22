import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { palette } from '../../theme';
import { Icon } from './Icon';
import { Text } from './Text';

/** Checkbox 22px radius 6; tercentang: latar ink + centang putih. */
export function Checkbox({ checked, onChange, label, style }: { checked: boolean; onChange: (v: boolean) => void; label: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={[styles.checkRow, style]}
    >
      <View style={[styles.checkbox, checked && styles.checkboxOn]}>{checked ? <Icon name="check" size={14} color={palette.white} strokeWidth={3} /> : null}</View>
      <Text variant="bodySm" style={styles.label}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 44, paddingVertical: 4 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: palette.gray300, alignItems: 'center', justifyContent: 'center', marginTop: 2, backgroundColor: palette.white },
  checkboxOn: { backgroundColor: palette.gray900, borderColor: palette.gray900 },
  label: { flex: 1 },
});
