import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { palette, radius, sizes, SCREEN_PADDING, statusTones, type StatusTone } from '../theme';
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
            <Text variant="bodySm" color={active ? palette.white : palette.gray900} style={{ fontFamily: 'PlusJakartaSans_600SemiBold' }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  status: { height: 24, paddingHorizontal: 10, borderRadius: radius.pill, justifyContent: 'center', alignSelf: 'flex-start' },
  statusText: { fontFamily: 'PlusJakartaSans_700Bold' },
  date: { backgroundColor: palette.lime300, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 16, alignSelf: 'flex-start' },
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
