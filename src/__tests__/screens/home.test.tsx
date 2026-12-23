import { screen, userEvent } from '@testing-library/react-native';
import HomeScreen from '../../../app/home';
import { ApiError } from '../../api/errors';
import { repos } from '../../data';
import { useAuthStore } from '../../stores/auth.store';
import { startMockApp, stopMockApp } from '../../test-utils/mock-app';
import { renderWithProviders } from '../../test-utils/render';
import { router } from '../../test-utils/router';

jest.mock('expo-router', () => jest.requireActual('../../test-utils/router').expoRouterMock);

const lock = jest.fn();
const logout = jest.fn(async () => {});
const button = (name: string) => screen.getByRole('button', { name });

async function open(auth: Partial<ReturnType<typeof useAuthStore.getState>> = {}) {
  useAuthStore.setState({ lock, logout, ...auth });
  await renderWithProviders(<HomeScreen />);
  return userEvent.setup();
}
/** Dialog punya tombol "Keluar" sendiri, setelah tombol "Keluar" di header. */
const confirmLogout = () => screen.getAllByRole('button', { name: 'Keluar' }).at(-1)!;

beforeEach(() => {
  startMockApp();
  lock.mockClear();
  logout.mockClear();
});
afterEach(stopMockApp);

describe('HomeScreen', () => {
  it('menyapa nasabah dan menampilkan saldonya', async () => {
    // Arrange
    const balance = 'Rp8.500.000';

    // Act
    await open();

    // Assert
    expect(screen.getByText('Hai, Dimas!')).toBeOnTheScreen();
    expect(await screen.findByText(balance)).toBeOnTheScreen();
  });

  it('memuat rekening setelah "Coba lagi"', async () => {
    // Arrange
    jest.spyOn(repos.accounts, 'list').mockRejectedValueOnce(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'x'));
    const user = await open();
    await screen.findByText('Rekening gagal dimuat');

    // Act
    await user.press(button('Coba lagi'));

    // Assert
    expect(await screen.findByText('Rp8.500.000')).toBeOnTheScreen();
    expect(screen.queryByText('Rekening gagal dimuat')).not.toBeOnTheScreen();
  });

  it('membuka SubSync dari pintasan', async () => {
    // Arrange
    const user = await open();

    // Act
    await user.press(button('SubSync'));

    // Assert
    expect(router.push).toHaveBeenCalledWith('/subsync');
  });

  it('memberi tahu fitur yang belum tersedia tanpa berpindah layar', async () => {
    // Arrange
    const user = await open();

    // Act
    await user.press(button('Transfer'));

    // Assert
    expect(screen.getByText('Transfer belum tersedia di demo SubSync')).toBeOnTheScreen();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('meminta konfirmasi sebelum keluar', async () => {
    // Arrange
    const user = await open();

    // Act
    await user.press(button('Keluar'));

    // Assert
    expect(screen.getByText('Keluar dari wondr?')).toBeOnTheScreen();
    expect(logout).not.toHaveBeenCalled();
  });

  it.each([
    { appLockEnabled: false, dipanggil: 'logout' },
    { appLockEnabled: true, dipanggil: 'lock' },
  ])('memanggil $dipanggil saat kunci app = $appLockEnabled', async ({ appLockEnabled }) => {
    // Arrange
    const user = await open({ appLockEnabled });
    await user.press(button('Keluar'));

    // Act
    await user.press(confirmLogout());

    // Assert
    expect(logout).toHaveBeenCalledTimes(appLockEnabled ? 0 : 1);
    expect(lock).toHaveBeenCalledTimes(appLockEnabled ? 1 : 0);
  });
});
