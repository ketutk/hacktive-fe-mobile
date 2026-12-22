import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { palette, radius, space } from '../../theme';
import { useScreenLayout } from '../layout/ScreenLayoutContext';

export interface SurfacePanelProps {
  children: ReactNode;
  background?: string;
}

/**
 * Template part · panel putih bersudut atas membulat yang mengisi sisa layar (beranda wondr).
 * Dipakai bersama `ScreenTemplate contentInset={false}`: panel yang memasang padding bawah
 * (termasuk ruang untuk aksi mengambang) sehingga latar putihnya menerus sampai dasar.
 */
export function SurfacePanel({ children, background = palette.white }: SurfacePanelProps) {
  const { bottom } = useScreenLayout();
  return <View style={[styles.panel, { backgroundColor: background, paddingBottom: bottom }]}>{children}</View>;
}

const styles = StyleSheet.create({
  panel: { borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, paddingTop: space[6], flexGrow: 1 },
});
