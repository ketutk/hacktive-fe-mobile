import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { palette, radius, shadow } from '../../theme';

/** Kartu konten putih (Design System §4.5): radius 20, border 1px gray-200 atau shadow-card. */
export function Card({
  children,
  style,
  elevated,
  tone = 'white',
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  elevated?: boolean;
  tone?: 'white' | 'teal' | 'lime';
}) {
  const bg = tone === 'teal' ? palette.teal100 : tone === 'lime' ? palette.lime100 : palette.white;
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: bg },
        tone === 'white' ? (elevated ? shadow.card : styles.border) : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, padding: 16, overflow: 'hidden' },
  border: { borderWidth: 1, borderColor: palette.gray200 },
});
