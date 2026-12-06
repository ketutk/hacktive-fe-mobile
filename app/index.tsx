import { ActivityIndicator, View } from 'react-native';
import { palette } from '../src/theme';

/** Layar transisi singkat; AuthNavigationGuard di _layout mengarahkan ke login/home. */
export default function Index() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.white }}>
      <ActivityIndicator color={palette.teal700} />
    </View>
  );
}
