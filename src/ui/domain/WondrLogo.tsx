import { View } from 'react-native';
import { fontFamily, palette } from '../../theme';
import { Text } from '../Text';

/**
 * Logo wondr by BNI (F0-05), dirender dari font agar tajam di semua ukuran.
 * `size="lg"` untuk layar login (M-01), `size="sm"` untuk header Beranda (M-02).
 */
export function WondrLogo({ size = 'sm' }: { size?: 'sm' | 'lg' }) {
  if (size === 'sm') {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'flex-end' }} accessibilityRole="image" accessibilityLabel="wondr by BNI">
        <Text style={{ fontFamily: fontFamily.extrabold, fontSize: 24, lineHeight: 26, letterSpacing: -1 }} color={palette.brandOrange}>
          wondr
        </Text>
        <Text style={{ fontFamily: fontFamily.semibold, fontSize: 8, lineHeight: 12, marginLeft: 2, marginBottom: 2 }} color={palette.gray600}>
          by<Text style={{ fontFamily: fontFamily.extrabold, fontSize: 8 }} color={palette.gray600}>BNI</Text>
        </Text>
      </View>
    );
  }
  return (
    <View style={{ alignItems: 'center' }} accessibilityRole="image" accessibilityLabel="wondr by BNI">
      <Text style={{ fontFamily: fontFamily.extrabold, fontSize: 76, lineHeight: 84, letterSpacing: -4 }} color={palette.brandOrange}>
        wondr
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', justifyContent: 'space-between', paddingHorizontal: 18 }}>
        <View style={{ width: 32, height: 5, borderRadius: 3, backgroundColor: palette.brandTeal }} />
        <Text style={{ fontFamily: fontFamily.semibold, fontSize: 15 }} color={palette.gray600}>
          by <Text style={{ fontFamily: fontFamily.extrabold, fontSize: 15 }} color={palette.gray600}>BNI</Text>
        </Text>
      </View>
    </View>
  );
}
