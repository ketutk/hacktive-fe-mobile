import { StyleSheet, View } from 'react-native';
import { palette, space } from '../../theme';
import { Icon, type IconName } from '../atoms/Icon';
import { Text } from '../atoms/Text';

export interface InlineHintProps {
  /** Teks catatan (satu kalimat pendek). */
  children: string;
  icon?: IconName;
}

/** Molecule · catatan kecil ikon + caption abu-abu, tanpa latar (mis. penjelasan status di bawah daftar). */
export function InlineHint({ children, icon = 'info' }: InlineHintProps) {
  return (
    <View style={styles.row}>
      <Icon name={icon} size={16} color={palette.gray600} />
      <Text variant="caption" color={palette.gray600} style={styles.text}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space[2], alignItems: 'flex-start', paddingHorizontal: space[1] },
  text: { flex: 1 },
});
