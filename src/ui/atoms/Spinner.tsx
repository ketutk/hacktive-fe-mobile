import { ActivityIndicator, type StyleProp, type ViewStyle } from 'react-native';
import { palette } from '../../theme';

/** Indikator memuat bawaan platform. Warna bawaan teal-700; di dalam tombol mengikuti warna teks tombol. */
export function Spinner({ color = palette.teal700, size = 'small', style }: { color?: string; size?: 'small' | 'large'; style?: StyleProp<ViewStyle> }) {
  return <ActivityIndicator color={color} size={size} style={style} />;
}
