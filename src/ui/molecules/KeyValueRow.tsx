import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { fontFamily, palette, space } from '../../theme';
import { Icon } from '../atoms/Icon';
import { Text } from '../atoms/Text';

export interface KeyValueRowProps {
  /** Label di kiri (abu-abu). */
  label: string;
  /** Nilai di kanan. String biasa, atau node bila butuh ikon (mis. "Face ID · 21 Des"). */
  value: ReactNode;
  /**
   * Penekanan nilai:
   * - `bold` (bawaan): bodySm tebal, gaya umum ringkasan.
   * - `none`: bodySm biasa (rincian biaya).
   * - `title`: nilai memakai varian title (nominal yang ditonjolkan).
   * - `total`: label dan nilai sama-sama title hitam (baris total).
   */
  emphasis?: 'none' | 'bold' | 'title' | 'total';
  /** `caption` untuk label kecil (kartu kekurangan saldo). Bawaan `bodySm`. */
  labelSize?: 'bodySm' | 'caption';
  valueColor?: string;
  /** Angka lebar tetap supaya nominal sejajar. */
  tabular?: boolean;
  /**
   * Bagian yang dipotong "…" bila baris terlalu panjang. Bawaan `value`.
   * `label`: label dipotong dan nilai utuh (label berisi nama biller/rekening).
   * `none`: nilai boleh turun baris (struk: nomor referensi panjang).
   */
  truncate?: 'value' | 'label' | 'none';
  /**
   * `inline` (bawaan): baris rapat di dalam kartu ringkasan (jarak diatur kartu).
   * `list`: baris daftar setinggi min. 46 dengan padding vertikal 12 (daftar info detail).
   */
  variant?: 'inline' | 'list';
  /** Garis pemisah di bawah baris (khusus `list`). */
  divider?: boolean;
  /** Membuat baris dapat ditekan dan menampilkan chevron. */
  onPress?: () => void;
  testID?: string;
}

/**
 * Molecule · satu baris "label — nilai". Menggantikan 7 komponen lokal yang mirip
 * (InfoRow & KV di detail, KV di aktivasi, Row di sukses & sheet konfirmasi, Fact di kartu error, baris struk).
 * Hanya presentasi: tidak memformat angka; nilai sudah diformat oleh layar.
 */
export function KeyValueRow({
  label,
  value,
  emphasis = 'bold',
  labelSize = 'bodySm',
  valueColor,
  tabular,
  truncate = 'value',
  variant = 'inline',
  divider,
  onPress,
  testID,
}: KeyValueRowProps) {
  const total = emphasis === 'total';
  const valueVariant = total || emphasis === 'title' ? 'title' : 'bodySm';
  const wraps = truncate === 'none';

  const body = (
    <View style={[styles.row, wraps && styles.top, variant === 'list' && styles.list, divider && styles.divider]} testID={testID}>
      <Text
        variant={total ? 'title' : labelSize}
        color={total ? palette.gray900 : palette.gray600}
        style={truncate === 'label' ? styles.flex : styles.fixed}
        numberOfLines={truncate === 'label' ? 1 : undefined}
      >
        {label}
      </Text>
      <View style={[styles.valueWrap, truncate === 'label' && styles.fixed, wraps && styles.grow]}>
        {typeof value === 'string' ? (
          <Text
            variant={valueVariant}
            color={valueColor}
            style={[styles.value, emphasis === 'bold' && styles.bold, tabular && styles.tabular]}
            numberOfLines={truncate === 'value' ? 1 : undefined}
          >
            {value}
          </Text>
        ) : (
          value
        )}
        {onPress ? <Icon name="next" size={16} color={palette.gray500} /> : null}
      </View>
    </View>
  );

  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${typeof value === 'string' ? value : ''}`} onPress={onPress}>
      {body}
    </Pressable>
  ) : (
    body
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[3] },
  top: { alignItems: 'flex-start' },
  list: { minHeight: 46, paddingVertical: space[3] },
  divider: { borderBottomWidth: 1, borderBottomColor: palette.gray200 },
  flex: { flex: 1 },
  fixed: { flexShrink: 0 },
  grow: { flexGrow: 1 },
  valueWrap: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: space[3] },
  value: { flexShrink: 1, textAlign: 'right' },
  bold: { fontFamily: fontFamily.bold },
  tabular: { fontVariant: ['tabular-nums'] },
});
