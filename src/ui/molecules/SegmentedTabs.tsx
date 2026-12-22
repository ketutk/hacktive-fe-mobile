import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { fontFamily, palette, radius, shadow } from '../../theme';
import { Text } from '../atoms/Text';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

/**
 * Segmented pill (Design System §4.4). `size="lg"` 52px untuk Insights/Transaksi/Growth & Bulan/Daftar,
 * `size="sm"` 36px (scrollable) untuk pemilih H-X.
 */
export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  size = 'lg',
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (v: T) => void;
  size?: 'lg' | 'sm';
}) {
  const h = size === 'lg' ? 52 : 36;
  const items = options.map((o) => {
    const active = o.value === value;
    return (
      <Pressable
        key={o.value}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        onPress={() => onChange(o.value)}
        hitSlop={size === 'sm' ? { top: 8, bottom: 8 } : undefined}
        style={[
          styles.item,
          size === 'lg' ? { flex: 1 } : { paddingHorizontal: 8, flexGrow: 1 },
          { height: h - 8, backgroundColor: active ? palette.lime200 : 'transparent' },
        ]}
      >
        <Text
          variant={size === 'lg' ? 'body' : 'bodySm'}
          color={active ? palette.gray900 : palette.gray800}
          style={{ fontFamily: active ? fontFamily.bold : fontFamily.medium }}
        >
          {o.label}
        </Text>
      </Pressable>
    );
  });

  if (size === 'sm') {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.wrap, { height: h, flexGrow: 1 }]} accessibilityRole="tablist">
        {items}
      </ScrollView>
    );
  }
  return (
    <View style={[styles.wrap, { height: h }]} accessibilityRole="tablist">
      {items}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: palette.white, borderRadius: radius.pill, padding: 4, ...shadow.xs },
  item: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
