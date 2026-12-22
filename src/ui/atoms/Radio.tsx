import { StyleSheet, View } from 'react-native';
import { palette } from '../../theme';

/** Lingkaran radio 20px (Design System §4.9): terpilih = latar ink + titik putih. Hanya tampilan; peran & aksi ada di pembungkusnya. */
export function Radio({ selected }: { selected: boolean }) {
  return <View style={[styles.radio, selected && styles.radioOn]}>{selected ? <View style={styles.radioDot} /> : null}</View>;
}

const styles = StyleSheet.create({
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: palette.gray300, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: palette.gray900, backgroundColor: palette.gray900 },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: palette.white },
});
