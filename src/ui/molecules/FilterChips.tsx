import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { fontFamily, palette, radius, SCREEN_PADDING, sizes } from '../../theme';
import { Text } from '../atoms/Text';

export interface FilterOption<T extends string> {
  value: T;
  label: string;
}

/** Baris filter chip yang bisa di-scroll horizontal. Aktif: latar ink, teks putih. */
export function FilterChips<T extends string>({
  options,
  value,
  onChange,
  inset = SCREEN_PADDING,
}: {
  options: FilterOption<T>[];
  value: T;
  onChange: (v: T) => void;
  inset?: number;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0, flexShrink: 0 }}
      contentContainerStyle={{ paddingHorizontal: inset, gap: 8 }}
      accessibilityRole="tablist"
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.value)}
            hitSlop={{ top: 4, bottom: 4 }}
            style={[styles.filter, active && styles.filterActive]}
          >
            <Text variant="bodySm" color={active ? palette.white : palette.gray900} style={{ fontFamily: fontFamily.semibold }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  filter: {
    height: sizes.chip,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: palette.gray200,
    backgroundColor: palette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterActive: { backgroundColor: palette.brandInk, borderColor: palette.brandInk },
});
