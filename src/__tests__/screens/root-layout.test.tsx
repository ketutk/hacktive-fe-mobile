import { act, render, screen, userEvent } from '@testing-library/react-native';
import RootLayout from '../../../app/_layout';
import { useAuthStore } from '../../stores/auth.store';
import { makeUser } from '../../test-utils/fixtures';
import { startMockApp, stopMockApp } from '../../test-utils/mock-app';
import { route, router } from '../../test-utils/router';

let mockFontsReady = true;

jest.mock('expo-router', () => jest.requireActual('../../test-utils/router').expoRouterMock);
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('../../theme', () => ({ ...jest.requireActual('../../theme'), useAppFonts: () => mockFontsReady }));
jest.mock('../../features/app/PushBridge', () => ({ PushBridge: () => null }));
jest.mock('../../dev/PushDevActions', () => ({ PushDevActions: () => null }));

type AuthState = Partial<ReturnType<typeof useAuthStore.getState>>;
const signedOut: AuthState = { user: null, isLocked: false };
const locked: AuthState = { user: null, isLocked: true };
const signedIn: AuthState = { user: makeUser(), isLocked: false };

async function renderAt(segments: string[], auth: AuthState) {
  route.segments = segments;
  useAuthStore.setState({ isLoading: false, ...auth, bootstrap: jest.fn(async () => {}) });
  return render(<RootLayout />);
}

beforeEach(() => {
  startMockApp();
  mockFontsReady = true;
});
afterEach(stopMockApp);

describe('penjaga rute', () => {
  it.each([
    { kasus: 'belum masuk membuka beranda', auth: signedOut, segments: ['home'] },
    { kasus: 'terkunci membuka detail langganan', auth: locked, segments: ['subsync', '[mandateId]'] },
    { kasus: 'terkunci dengan data nasabah masih ada', auth: { ...signedIn, isLocked: true }, segments: ['home'] },
    { kasus: 'belum masuk di rute awal', auth: signedOut, segments: [] },
  ])('mengalihkan ke login saat $kasus', async ({ auth, segments }) => {
    // Arrange
    const target = '/(auth)/login';

    // Act
    await renderAt(segments, auth);

    // Assert
    expect(router.replace).toHaveBeenCalledWith(target);
  });

  it.each([
    { segments: ['help'], auth: signedOut },
    { segments: ['branches'], auth: locked },
    { segments: ['(auth)', 'login'], auth: signedOut },
    { segments: ['subsync', 'catalog'], auth: signedIn },
    { segments: ['help'], auth: signedIn },
  ])('tidak mengalihkan dari $segments', async ({ segments, auth }) => {
    // Arrange
    const current = segments;

    // Act
    await renderAt(current, auth);

    // Assert
    expect(useAuthStore.getState().bootstrap).toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it.each([{ segments: ['(auth)', 'login'] }, { segments: [] }])('membawa nasabah yang sudah masuk ke beranda dari $segments', async ({ segments }) => {
    // Arrange
    const auth = signedIn;

    // Act
    await renderAt(segments, auth);

    // Assert
    expect(router.replace).toHaveBeenCalledWith('/home');
  });

  it('menunggu sesi selesai dipulihkan sebelum mengalihkan', async () => {
    // Arrange
    const auth: AuthState = { ...signedOut, isLoading: true };

    // Act
    await renderAt(['home'], auth);

    // Assert
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('keluar dari layar akun begitu sesi berakhir', async () => {
    // Arrange
    await renderAt(['subsync'], signedIn);

    // Act
    await act(async () => useAuthStore.setState(signedOut));

    // Assert
    expect(router.replace).toHaveBeenCalledWith('/(auth)/login');
  });
});

describe('persiapan app', () => {
  it('tidak memulihkan sesi sebelum font siap', async () => {
    // Arrange
    mockFontsReady = false;

    // Act
    await renderAt(['home'], signedOut);

    // Assert
    expect(useAuthStore.getState().bootstrap).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('sheet sesi berakhir', () => {
  it('tidak bisa ditutup dengan mengetuk latar', async () => {
    // Arrange
    await renderAt(['home'], signedIn);
    await act(async () => useAuthStore.setState({ sessionExpired: true }));

    // Act
    await userEvent.setup().press(screen.getByLabelText('Tutup', { includeHiddenElements: true }));

    // Assert
    expect(screen.getByText('Sesi kamu berakhir')).toBeOnTheScreen();
    expect(useAuthStore.getState().sessionExpired).toBe(true);
  });

  it('"Masuk Lagi" menutup sheet dan membawa ke login', async () => {
    // Arrange
    await renderAt(['home'], signedIn);
    await act(async () => useAuthStore.setState({ sessionExpired: true }));

    // Act
    await userEvent.setup().press(screen.getByRole('button', { name: 'Masuk Lagi' }));

    // Assert
    expect(screen.queryByText('Sesi kamu berakhir')).not.toBeOnTheScreen();
    expect(router.replace).toHaveBeenCalledWith('/(auth)/login');
  });
});
