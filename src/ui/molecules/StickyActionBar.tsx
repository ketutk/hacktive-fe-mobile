import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SCREEN_PADDING, palette, shadow, space } from '../../theme';

export interface StickyActionBarProps {
  /** Satu atau beberapa tombol (Button atom). */
  children: ReactNode;
  /** Latar bar; samakan dengan latar layar, atau putih untuk bar yang menimpa konten bergulir. */
  background?: string;
  /** Garis tipis di atas bar, untuk layar yang kontennya bergulir di bawah bar. */
  divider?: boolean;
  /** Bayangan tipis (shadow.xs) agar bar terangkat dari konten (detail langganan, aktivasi). */
  elevated?: boolean;
  /** `column` (bawaan): tombol ditumpuk. `row`: tombol berdampingan (Jeda + Hentikan). */
  direction?: 'column' | 'row';
  /** Jarak antar-tombol. Bawaan 8 untuk tumpukan, 12 untuk berdampingan. */
  gap?: number;
}

/**
 * Molecule · bar aksi di dasar layar (CTA utama).
 * Tidak menghitung safe-area sendiri: ScreenTemplate menambahkan inset bawah ke slot `footer`
 * sehingga rumus inset tidak lagi berbeda-beda per layar (temuan T4).
 */
export function StickyActionBar({ children, background = palette.gray25, divider, elevated, direction = 'column', gap }: StickyActionBarProps) {
  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: background, flexDirection: direction, gap: gap ?? (direction === 'row' ? space[3] : space[2]) },
        divider && styles.divider,
        elevated && shadow.xs,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: SCREEN_PADDING, paddingVertical: space[3] },
  divider: { borderTopWidth: 1, borderTopColor: palette.gray200 },
});
