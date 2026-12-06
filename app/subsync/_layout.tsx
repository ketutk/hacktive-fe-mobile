import { Stack } from 'expo-router';
import { palette } from '../../src/theme';

export default function SubsyncLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.white }, animation: 'slide_from_right' }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="success" options={{ gestureEnabled: false, animation: 'fade' }} />
    </Stack>
  );
}
