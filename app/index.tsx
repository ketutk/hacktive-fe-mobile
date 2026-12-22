import { View } from 'react-native';
import { palette } from '../src/theme';
import { Spinner } from '../src/ui/atoms';

/** Layar transisi singkat; AuthNavigationGuard di _layout mengarahkan ke login/home. */
export default function Index() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.white }}>
      <Spinner />
    </View>
  );
}
