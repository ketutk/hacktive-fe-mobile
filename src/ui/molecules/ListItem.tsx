import type { ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { palette } from '../../theme';
import { Icon } from '../atoms/Icon';
import { Text } from '../atoms/Text';

/**
 * Baris list (Design System §4.6): min 64px; kiri logo/tile, tengah judul+sub, kanan nominal + chip / chevron.
 * Layar sempit (< 380 pt, mis. iPhone SE): chip status (`rightSub`) pindah ke baris sendiri di bawah agar nama biller
 * tidak terpotong oleh chip panjang seperti "Berhasil (dicoba ulang)". Judul dan sub-teks boleh 2 baris.
 */
const COMPACT_WIDTH = 380;

export function ListItem({
  left,
  title,
  subtitle,
  right,
  rightSub,
  chevron,
  divider = true,
  subtitleLines = 2,
  onPress,
}: {
  left?: ReactNode;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  rightSub?: ReactNode;
  chevron?: boolean;
  divider?: boolean;
  subtitleLines?: number;
  onPress?: () => void;
}) {
  const compact = useWindowDimensions().width < COMPACT_WIDTH;
  const chipBelow = compact && rightSub && right;
  const main = (
    <View style={styles.mid}>
      <Text variant="title" numberOfLines={2}>
        {title}
      </Text>
      {subtitle ? (
        <Text variant="bodySm" color={palette.gray600} numberOfLines={subtitleLines}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
  const side =
    right || (rightSub && !chipBelow) ? (
      <View style={styles.right}>
        {right}
        {chipBelow ? null : rightSub}
      </View>
    ) : null;
  const content = (
    <View style={[styles.row, divider && styles.divider]}>
      {left}
      {chipBelow ? (
        <View style={styles.stack}>
          <View style={styles.inner}>
            {main}
            {side}
          </View>
          <View style={styles.chipBelow}>{rightSub}</View>
        </View>
      ) : (
        <>
          {main}
          {side}
        </>
      )}
      {chevron ? <Icon name="next" size={20} color={palette.gray500} /> : null}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 64, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  divider: { borderBottomWidth: 1, borderBottomColor: palette.gray200 },
  mid: { flex: 1, gap: 2 },
  right: { alignItems: 'flex-end', gap: 4 },
  stack: { flex: 1, gap: 6 },
  inner: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  chipBelow: { alignSelf: 'flex-start' },
});
