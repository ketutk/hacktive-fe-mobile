import { StyleSheet, View } from 'react-native';
import { fontFamily, palette, radius } from '../../theme';
import { Text } from './Text';

/** Chip tanggal pada hero (pill lime-300). */
export function DateChip({ label }: { label: string }) {
  return (
    <View style={styles.date}>
      <Text variant="body" color={palette.gray900} style={styles.text}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  date: { backgroundColor: palette.lime300, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 16, alignSelf: 'flex-start' },
  text: { fontFamily: fontFamily.semibold },
});
