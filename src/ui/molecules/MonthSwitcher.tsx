import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../atoms/Icon';
import { Text } from '../atoms/Text';

export interface MonthSwitcherProps {
  /** Label bulan yang sudah diformat, mis. "Desember 2026". */
  label: string;
  onPrev: () => void;
  onNext: () => void;
  /** Slot kanan, mis. pemilih tampilan Bulan/Daftar. Slot ini yang menyusut bila ruang sempit. */
  right?: ReactNode;
}

/** Molecule · navigasi bulan: panah kiri, nama bulan, panah kanan, dan slot kanan. */
export function MonthSwitcher({ label, onPrev, onNext, right }: MonthSwitcherProps) {
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel="Bulan sebelumnya" onPress={onPrev} style={styles.arrow} hitSlop={6}>
        <Icon name="back" size={20} />
      </Pressable>
      {/* Nama bulan tidak boleh menyusut: di iOS (font lebih lebar) "Desember 2026" terpotong jadi "Desem…".
          Yang mengalah adalah slot kanan. */}
      <Text variant="title" style={styles.label} numberOfLines={1} accessibilityLiveRegion="polite">
        {label}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Bulan berikutnya" onPress={onNext} style={styles.arrow} hitSlop={6}>
        <Icon name="next" size={20} />
      </Pressable>
      <View style={styles.spacer} />
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  label: { flexShrink: 0, textAlign: 'center' },
  spacer: { flex: 1, minWidth: 0 },
});
