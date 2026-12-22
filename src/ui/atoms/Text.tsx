import { Text as RNText, type TextProps as RNTextProps } from 'react-native';
import { palette, typography, type TypographyKey } from '../../theme';

export interface TextProps extends RNTextProps {
  variant?: TypographyKey;
  color?: string;
  align?: 'left' | 'center' | 'right';
}

/** Teks bertipografi Design System. Semua teks di aplikasi memakai komponen ini. */
export function Text({ variant = 'body', color = palette.gray900, align, style, ...rest }: TextProps) {
  const role = rest.accessibilityRole ?? (variant === 'h1' || variant === 'h2' || variant === 'h3' ? 'header' : undefined);
  return <RNText {...rest} accessibilityRole={role} style={[typography[variant], { color }, align ? { textAlign: align } : null, style]} />;
}
