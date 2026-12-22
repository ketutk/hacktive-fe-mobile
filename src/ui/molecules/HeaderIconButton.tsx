import { Pressable, StyleSheet, View } from 'react-native';
import { palette } from '../../theme';
import { Icon, type IconName } from '../atoms/Icon';
import { Text } from '../atoms/Text';

export interface HeaderIconButtonProps {
  icon: IconName;
  label: string;
  /** Titik oranye "belum dibaca". Label aksesibilitas ikut menyebutkannya. */
  dot?: boolean;
  onPress: () => void;
  /** Warna latar header, dipakai sebagai cincin titik agar terlihat terpisah dari ikon. */
  background?: string;
}

/** Molecule · tombol ikon berlabel di header beranda (Notifikasi, Bukti Transaksi). */
export function HeaderIconButton({ icon, label, dot, onPress, background = palette.gray50 }: HeaderIconButtonProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={dot ? `${label}, ada yang belum dibaca` : label} onPress={onPress} style={styles.action} hitSlop={6}>
      <View>
        <Icon name={icon} size={24} />
        {dot ? <View style={[styles.dot, { borderColor: background }]} /> : null}
      </View>
      <Text variant="caption" style={styles.label}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  action: { alignItems: 'center', gap: 4, minWidth: 44 },
  dot: { position: 'absolute', top: -1, right: -2, width: 9, height: 9, borderRadius: 5, backgroundColor: palette.brandOrange, borderWidth: 1.5 },
  label: { fontSize: 11 },
});
