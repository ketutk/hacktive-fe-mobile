import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { palette } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';

/** Baris list (Design System §4.6): min 64px; kiri logo/tile, tengah judul+sub, kanan nominal + chip / chevron. */
export function ListItem({
  left,
  title,
  subtitle,
  right,
  rightSub,
  chevron,
  divider = true,
  subtitleLines = 1,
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
  const content = (
    <View style={[styles.row, divider && styles.divider]}>
      {left}
      <View style={styles.mid}>
        <Text variant="title" numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="bodySm" color={palette.gray600} numberOfLines={subtitleLines}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right || rightSub ? (
        <View style={styles.right}>
          {right}
          {rightSub}
        </View>
      ) : null}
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
});
