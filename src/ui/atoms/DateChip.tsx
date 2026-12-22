import { StyleSheet, View } from 'react-native';
import { fontFamily, palette, radius } from '../../theme';
import { Text } from './Text';

/** Chip tanggal pada hero (pill). Pembesaran huruf dibatasi supaya tidak menimpa gambar di sebelahnya. */
export function DateChip({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.date, { backgroundColor: color }]}>
      <Text variant="label" maxFontSizeMultiplier={1.3} color={palette.gray900} style={styles.text}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  date: { borderRadius: radius.pill, paddingVertical: 7, paddingHorizontal: 12, alignSelf: 'flex-start' },
  text: { fontFamily: fontFamily.semibold },
});
