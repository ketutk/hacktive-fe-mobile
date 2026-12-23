import { act, cleanup, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { StyleSheet } from 'react-native';
import { queryClient } from '../../api/queryClient';
import { startMockApp, stopMockApp } from '../../test-utils/mock-app';
import { sizes } from '../../theme';

let mockBottom = 0;
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, left: 0, right: 0, bottom: mockBottom }),
}));
jest.mock('../../theme', () => ({ ...jest.requireActual('../../theme'), useAppFonts: () => true }));
jest.mock('../../features/app/PushBridge', () => ({ PushBridge: () => null }));
jest.mock('../../dev/PushDevActions', () => ({ PushDevActions: () => null }));

/** Tinggi wadah tab bar: leluhur pertama label tab yang tingginya ditetapkan. */
function tabBarHeight() {
  let node = screen.getByText('Kalender').parent;
  while (node) {
    const { height } = StyleSheet.flatten(node.props.style) ?? {};
    if (typeof height === 'number') return height;
    node = node.parent;
  }
  return null;
}

beforeEach(() => startMockApp());
afterEach(async () => {
  await cleanup();
  queryClient.clear();
  stopMockApp();
});

it.each([
  { navigasi: 'tanpa safe area', bottom: 0 },
  { navigasi: 'gestur Android', bottom: 24 },
  { navigasi: '3 tombol Android', bottom: 48 },
])('tab bar SubSync menyisakan ruang penuh di atas safe area ($navigasi)', async ({ bottom }) => {
  // Arrange
  mockBottom = bottom;

  // Act
  await renderRouter('./app', { initialUrl: '/subsync' });
  await act(async () => void jest.advanceTimersByTime(1));

  // Assert
  expect(tabBarHeight()).toBe(sizes.tabBar + bottom);
});
