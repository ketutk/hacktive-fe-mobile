import { View, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Lingkaran dekoratif berposisi absolut (blob latar layar, aksen di kartu hero/saldo).
 * Letak diatur lewat `style` (`top`/`right`/`bottom`/`left`); tidak dibaca pembaca layar.
 */
export function DecorCircle({ size, color, style }: { size: number; color: string; style?: StyleProp<ViewStyle> }) {
  return <View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]} />;
}
