import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { palette, radius } from '../../theme';
import { Radio } from '../atoms/Radio';

/** Molecule · kartu radio (atom `Radio` + isi) untuk memilih rekening (Design System §4.9). Terpilih: border 2px ink + radio terisi. */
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
      <Radio selected={selected} />
      <View style={styles.content}>{children}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  radioCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.alert, borderWidth: 1.5, borderColor: palette.gray200, backgroundColor: palette.white },
  radioCardOn: { borderWidth: 2, borderColor: palette.gray900, padding: 13.5 },
  content: { flex: 1 },
});
