import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import { palette, sizes } from '../../theme';
import { Icon, type IconName } from './Icon';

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
