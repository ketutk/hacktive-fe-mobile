/**
 * Tumpukan layar dengan expo-router ASLI (bukan tiruan `test-utils/router`): yang diuji adalah apa yang tersisa di
 * bawah layar Login setelah sesi berakhir, karena itulah yang terbuka oleh tombol Back atau geser dari tepi.
 */
import { act, cleanup, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter, testRouter } from 'expo-router/testing-library';
import { queryClient } from '../../api/queryClient';
import { useAuthStore } from '../../stores/auth.store';
import { makeUser } from '../../test-utils/fixtures';
import { startMockApp, stopMockApp } from '../../test-utils/mock-app';

jest.mock('../../theme', () => ({ ...jest.requireActual('../../theme'), useAppFonts: () => true }));
jest.mock('../../features/app/PushBridge', () => ({ PushBridge: () => null }));
jest.mock('../../dev/PushDevActions', () => ({ PushDevActions: () => null }));

const BALANCE = 'Rp8.500.000';
const auth = () => useAuthStore.getState();
const balances = () => screen.queryAllByText(BALANCE, { includeHiddenElements: true });
/** Selesaikan query mock dan perpindahan layar yang masih berjalan. */
const settle = () => act(async () => void jest.advanceTimersByTime(1));

async function openAt(initialUrl: string) {
  await renderRouter('./app', { initialUrl });
  await settle();
}
/** Panah kembali di layar teratas, seperti nasabah memakainya. */
async function pressBack() {
  await fireEvent.press(screen.getAllByRole('button', { name: 'Kembali' }).at(-1)!);
  await settle();
}
async function end(session: () => unknown) {
  await act(async () => void (await session()));
  await settle();
}

beforeEach(() => startMockApp());
afterEach(async () => {
  await cleanup();
  queryClient.clear();
  stopMockApp();
});

it.each(['/subsync', '/subsync/notifications', '/subsync/settings'])('panah kembali dari %s kembali ke Beranda yang sama', async (path) => {
  // Arrange
  await openAt('/home');
  await testRouter.push(path);
  await settle();

  // Act
  await pressBack();

  // Assert
  expect(screen).toHavePathname('/home');
  expect(testRouter.canGoBack()).toBe(false);
});

describe('setelah sesi berakhir', () => {
  it.each([
    { cara: 'terkunci biometrik', session: () => auth().lock() },
    { cara: 'logout penuh', session: () => auth().logout() },
    { cara: 'token mati', session: () => auth().acknowledgeSessionExpired() },
  ])('tidak ada layar akun di bawah Login ($cara)', async ({ session }) => {
    // Arrange
    await openAt('/home');
    await testRouter.push('/subsync');
    await testRouter.push('/subsync/history');
    await settle();
    expect(balances()).not.toHaveLength(0);

    // Act
    await end(session);

    // Assert
    expect(screen).toHavePathname('/login');
    expect(testRouter.canGoBack()).toBe(false);
    expect(balances()).toHaveLength(0);
  });

  it('tidak ada Beranda di bawah Login setelah kembali dari SubSync', async () => {
    // Arrange
    await openAt('/home');
    await testRouter.push('/subsync');
    await settle();
    await pressBack();

    // Act
    await end(() => auth().lock());

    // Assert
    expect(screen).toHavePathname('/login');
    expect(testRouter.canGoBack()).toBe(false);
    expect(balances()).toHaveLength(0);
  });

  it('sesi yang berakhir di Pusat Bantuan tetap bisa sampai ke Login', async () => {
    // Arrange
    await openAt('/home');
    await testRouter.push('/help');

    // Act
    await end(() => auth().logout());
    await pressBack();

    // Assert
    expect(screen).toHavePathname('/login');
    expect(testRouter.canGoBack()).toBe(false);
  });
});

describe('penjaga rute', () => {
  it('nasabah yang masuk lagi mendarat di Beranda tanpa Login di bawahnya', async () => {
    // Arrange
    await openAt('/home');
    await end(() => auth().lock());

    // Act
    await end(() => useAuthStore.setState({ user: makeUser(), isLocked: false }));

    // Assert
    expect(screen).toHavePathname('/home');
    expect(testRouter.canGoBack()).toBe(false);
  });

  it('tautan ke layar akun saat belum masuk berakhir di Login', async () => {
    // Arrange
    useAuthStore.setState({ user: null });

    // Act
    await openAt('/subsync/history');

    // Assert
    expect(screen).toHavePathname('/login');
    expect(testRouter.canGoBack()).toBe(false);
  });

  it('tautan ke layar akun dipertahankan selama sesi masih dipulihkan', async () => {
    // Arrange
    useAuthStore.setState({ user: null, isLoading: true, bootstrap: jest.fn(async () => {}) });
    await openAt('/subsync/history');

    // Act
    await end(() => useAuthStore.setState({ user: makeUser(), isLoading: false }));

    // Assert
    expect(screen).toHavePathname('/subsync/history');
  });
});
