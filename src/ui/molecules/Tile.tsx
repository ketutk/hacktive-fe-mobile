import { Pressable, StyleSheet, View } from 'react-native';
import { palette, radius } from '../../theme';
import { Icon, type IconName } from '../atoms/Icon';
import { Text } from '../atoms/Text';

/** Tile ikon quick-action / fitur (Design System §4.3). Kotak pastel, ikon hitam, label di bawah. */
export function Tile({
  icon,
  label,
  color,
  size = 64,
  badge,
  outlined,
  onPress,
}: {
  icon: IconName;
  label: string;
  color: string;
  size?: number;
  badge?: string;
  outlined?: boolean;
  onPress?: () => void;
}) {
  const r = size >= 96 ? radius.tileLg : radius.tile;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.wrap, { opacity: pressed ? 0.8 : 1 }]}>
      <View
        style={[
          { width: size, height: size, borderRadius: r, backgroundColor: outlined ? palette.white : color, alignItems: 'center', justifyContent: 'center' },
          outlined && { borderWidth: 1.5, borderColor: palette.gray200 },
        ]}
      >
        <Icon name={icon} size={size >= 96 ? 40 : 28} />
        {badge ? (
          <View style={styles.badge}>
            <Text variant="overline" color={palette.gray900}>
              {badge}
            </Text>
          </View>
        ) : null}
      </View>
      <Text variant="label" align="center" numberOfLines={2} style={{ maxWidth: size + 40 }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 8 },
  badge: { position: 'absolute', top: -6, right: -6, backgroundColor: palette.brandOrange, borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 2 },
});
