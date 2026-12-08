import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { palette, radius } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';

/** Toggle gaya iOS 51×31 (Design System §4.9). */
export function Toggle({ value, onValueChange, label, disabled }: { value: boolean; onValueChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  const x = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(x, { toValue: value ? 1 : 0, duration: 200, useNativeDriver: false }).start();
  }, [value, x]);
  const bg = x.interpolate({ inputRange: [0, 1], outputRange: [palette.gray300, palette.teal500] });
  const left = x.interpolate({ inputRange: [0, 1], outputRange: [2, 22] });
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      hitSlop={8}
    >
      <Animated.View style={[styles.toggle, { backgroundColor: bg, opacity: disabled ? 0.5 : 1 }]}>
        <Animated.View style={[styles.knob, { left }]} />
      </Animated.View>
    </Pressable>
  );
}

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
      <Text variant="bodySm" style={{ flex: 1 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Kartu radio untuk memilih rekening (Design System §4.9). Terpilih: border 2px ink + radio terisi. */
export function RadioCard({
  selected,
  onPress,
  children,
  disabled,
}: {
  selected: boolean;
  onPress: () => void;
  children: React.ReactNode;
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
  toggle: { width: 51, height: 31, borderRadius: 16, justifyContent: 'center' },
  knob: {
    position: 'absolute',
    width: 27,
    height: 27,
    borderRadius: 14,
    backgroundColor: palette.white,
    shadowColor: '#0E0E0E',
    shadowOpacity: 0.2,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 44, paddingVertical: 4 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: palette.gray300, alignItems: 'center', justifyContent: 'center', marginTop: 2, backgroundColor: palette.white },
  checkboxOn: { backgroundColor: palette.gray900, borderColor: palette.gray900 },
  radioCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.alert, borderWidth: 1.5, borderColor: palette.gray200, backgroundColor: palette.white },
  radioCardOn: { borderWidth: 2, borderColor: palette.gray900, padding: 13.5 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: palette.gray300, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: palette.gray900, backgroundColor: palette.gray900 },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: palette.white },
});
