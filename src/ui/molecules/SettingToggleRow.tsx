import { StyleSheet, View } from 'react-native';
import { palette, space } from '../../theme';
import { Toggle } from '../atoms/Toggle';
import { Text } from '../atoms/Text';

export interface SettingToggleRowProps {
  /** Judul pengaturan; juga dipakai sebagai label aksesibilitas Toggle. */
  title: string;
  /** Penjelasan singkat di bawah judul. */
  description?: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  /** Garis pemisah di bawah baris (matikan untuk baris terakhir dalam kartu). */
  divider?: boolean;
}

/**
 * Molecule · baris pengaturan "judul + deskripsi + Toggle" (M-10).
 * Hanya presentasi: nilai dan penyimpanan dikelola layar pemanggil.
 */
export function SettingToggleRow({ title, description, value, onValueChange, disabled, divider = false }: SettingToggleRowProps) {
  return (
    <View style={[styles.row, divider && styles.divider]}>
      <View style={styles.text}>
        <Text variant="title">{title}</Text>
        {description ? (
          <Text variant="caption" color={palette.gray600}>
            {description}
          </Text>
        ) : null}
      </View>
      <Toggle value={value} onValueChange={onValueChange} label={title} disabled={disabled} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 70, paddingVertical: space[3], flexDirection: 'row', alignItems: 'center', gap: space[3] },
  divider: { borderBottomWidth: 1, borderBottomColor: palette.gray200 },
  text: { flex: 1 },
});
