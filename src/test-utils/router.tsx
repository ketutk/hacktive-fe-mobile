import { useEffect, type ReactNode } from 'react';

/**
 * Pengganti expo-router yang hanya mencatat navigasi. Pakai di test layar:
 * `jest.mock('expo-router', () => jest.requireActual('../../test-utils/router').expoRouterMock);`
 */
export const router = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  dismissTo: jest.fn(),
  canGoBack: jest.fn(() => true),
};

/** Diisi test sebelum render: parameter rute dan segmen yang sedang aktif. */
export const route: { params: Record<string, string>; segments: string[] } = { params: {}, segments: [] };

const Navigator = Object.assign(({ children }: { children?: ReactNode }) => <>{children}</>, { Screen: () => null, Protected: () => null });

export const expoRouterMock = {
  useRouter: () => router,
  useLocalSearchParams: () => route.params,
  useSegments: () => route.segments,
  useFocusEffect: (effect: () => void | (() => void)) => useEffect(effect, [effect]),
  Stack: Navigator,
  Tabs: Navigator,
};

export function resetRouter() {
  Object.values(router).forEach((fn) => fn.mockClear());
  route.params = {};
  route.segments = [];
}
