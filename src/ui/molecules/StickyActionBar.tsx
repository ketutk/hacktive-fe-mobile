import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SCREEN_PADDING, palette, space } from '../../theme';

export interface StickyActionBarProps {
  /** Satu atau beberapa tombol (Button atom). Ditumpuk vertikal dengan jarak 8. */
  children: ReactNode;
  /** Latar bar; samakan dengan latar layar. */
  background?: string;
  /** Garis tipis di atas bar, untuk layar yang kontennya bergulir di bawah bar. */
  divider?: boolean;
}

/**
 * Molecule · bar aksi di dasar layar (CTA utama).
 * Tidak menghitung safe-area sendiri: ScreenTemplate menambahkan inset bawah ke slot `footer`
 * sehingga rumus inset tidak lagi berbeda-beda per layar (temuan T4).
 */
export function StickyActionBar({ children, background = palette.gray25, divider }: StickyActionBarProps) {
  return <View style={[styles.bar, { backgroundColor: background }, divider && styles.divider]}>{children}</View>;
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: SCREEN_PADDING, paddingVertical: space[3], gap: space[2] },
  divider: { borderTopWidth: 1, borderTopColor: palette.gray200 },
});
