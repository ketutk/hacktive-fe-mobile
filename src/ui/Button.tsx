import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { palette, radius, sizes } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'outline' | 'dark' | 'lime' | 'danger' | 'textDanger' | 'textLink';
export type ButtonSize = 'L' | 'M' | 'S';

const HEIGHT: Record<ButtonSize, number> = { L: sizes.buttonL, M: sizes.buttonM, S: sizes.buttonS };
const PAD_X: Record<ButtonSize, number> = { L: 24, M: 20, S: 14 };
const TEXT: Record<ButtonSize, 'title' | 'label'> = { L: 'title', M: 'title', S: 'label' };

const VARIANT: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: palette.teal500, fg: palette.gray900 },
  outline: { bg: palette.white, fg: palette.gray900, border: palette.gray200 },
  dark: { bg: palette.brandInk, fg: palette.white },
  lime: { bg: palette.lime200, fg: palette.gray900 },
  danger: { bg: palette.dangerStrong, fg: palette.white },
  textDanger: { bg: 'transparent', fg: palette.dangerStrong },
  textLink: { bg: 'transparent', fg: palette.orange700 },
};

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  /** Untuk pembaca layar bila `label` saja kurang jelas (mis. tombol yang sama di tiap baris daftar). */
  accessibilityLabel?: string;
}

/** Tombol pill (Design System §4.1). Teks hitam di atas pastel, putih hanya di dark/danger. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'L',
  icon,
  disabled,
  loading,
  fullWidth = true,
  style,
  testID,
  accessibilityLabel = label,
}: ButtonProps) {
  const v = VARIANT[variant];
  const isText = variant === 'textDanger' || variant === 'textLink';
  const inactive = disabled || loading;
  const bg = disabled && !isText ? palette.gray50 : v.bg;
  const fg = disabled ? palette.gray500 : v.fg;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      accessibilityLabel={accessibilityLabel}
      disabled={inactive}
      onPress={onPress}
      hitSlop={size === 'S' ? { top: 6, bottom: 6, left: 4, right: 4 } : undefined}
      style={({ pressed }) => [
        styles.base,
        {
          height: isText ? undefined : HEIGHT[size],
          minHeight: isText ? sizes.minTap : undefined,
          paddingHorizontal: isText ? 8 : PAD_X[size],
          backgroundColor: bg,
          borderColor: v.border && !disabled ? v.border : 'transparent',
          borderWidth: v.border ? 1.5 : 0,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
          transform: [{ scale: pressed ? 0.98 : 1 }],
          opacity: pressed ? 0.94 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {icon ? <Icon name={icon} size={size === 'S' ? 16 : 20} color={fg} /> : null}
          <Text variant={TEXT[size]} color={fg} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/** Tombol ikon bulat (Design System §4.2): 48px abu, atau 40px transparan untuk app bar. */
export function IconButton({
  icon,
  onPress,
  label,
  variant = 'filled',
  color = palette.gray900,
  style,
}: {
  icon: IconName;
  onPress?: () => void;
  label: string;
  variant?: 'filled' | 'ghost';
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const size = variant === 'filled' ? 48 : sizes.minTap;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: variant === 'filled' ? palette.gray50 : 'transparent',
          opacity: pressed ? 0.7 : 1,
        },
        style,
      ]}
    >
      <Icon name={icon} size={24} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
