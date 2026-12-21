import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { radius, shadow } from '../../theme';

export interface FloatingActionProps {
  /** Biasanya satu `Button` atom (CTA utama) atau pil aksi kustom. */
  children: ReactNode;
  /** `stretch` (bawaan): selebar layar dikurangi padding. `center`: selebar isi, di tengah. */
  align?: 'stretch' | 'center';
  /** Bayangan FAB di pembungkus. Matikan bila isi sudah punya bayangan sendiri. Bawaan `true`. */
  elevated?: boolean;
}

/**
 * Molecule · aksi mengambang di atas konten (CTA "Tambah Autodebet", pil QRIS).
 * Dipakai lewat slot `floating` di `ScreenTemplate`: template yang mengatur posisi absolut,
 * inset bawah, dan ruang kosong di ujung konten supaya item terakhir tidak tertutup.
 */
export function FloatingAction({ children, align = 'stretch', elevated = true }: FloatingActionProps) {
  return <View style={[styles.wrap, elevated && shadow.fab, align === 'center' && styles.center]}>{children}</View>;
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.pill },
  center: { alignSelf: 'center' },
});
