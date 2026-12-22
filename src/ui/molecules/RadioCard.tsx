import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { palette, radius } from '../../theme';

/** Kartu radio untuk memilih rekening (Design System §4.9). Terpilih: border 2px ink + radio terisi. */
export function RadioCard({
  selected,
  onPress,
  children,
  disabled,
}: {
  selected: boolean;
  onPress: () => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.radioCard, selected && styles.radioCardOn, disabled && { opacity: 0.5 }]}
    >
      <View style={[styles.radio, selected && styles.radioOn]}>{selected ? <View style={styles.radioDot} /> : null}</View>
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  radioCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.alert, borderWidth: 1.5, borderColor: palette.gray200, backgroundColor: palette.white },
  radioCardOn: { borderWidth: 2, borderColor: palette.gray900, padding: 13.5 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: palette.gray300, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: palette.gray900, backgroundColor: palette.gray900 },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: palette.white },
});
