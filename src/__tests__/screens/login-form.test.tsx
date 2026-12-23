import { screen, userEvent } from '@testing-library/react-native';
import LoginFormScreen from '../../../app/(auth)/login-form';
import { ApiError } from '../../api/errors';
import { useAuthStore } from '../../stores/auth.store';
import { startMockApp, stopMockApp } from '../../test-utils/mock-app';
import { renderWithProviders } from '../../test-utils/render';

jest.mock('expo-router', () => jest.requireActual('../../test-utils/router').expoRouterMock);

const login = jest.fn<Promise<void>, [string, string]>();

async function openAndFill() {
  useAuthStore.setState({ user: null, login });
  await renderWithProviders(<LoginFormScreen />);
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Email'), 'dimas.aditya@gmail.com');
  await user.type(screen.getByLabelText('Password'), 'Password123!');
  return user;
}
const submit = () => screen.getByRole('button', { name: 'Masuk' });

beforeEach(() => {
  startMockApp();
  login.mockReset().mockResolvedValue(undefined);
});
afterEach(stopMockApp);

describe('LoginFormScreen', () => {
  it('mengirim email dan password yang diisi', async () => {
    // Arrange
    const user = await openAndFill();

    // Act
    await user.press(submit());

    // Assert
    expect(login).toHaveBeenCalledTimes(1);
    expect(login).toHaveBeenCalledWith('dimas.aditya@gmail.com', 'Password123!');
  });

  it('menampilkan error di kolom password tanpa membocorkan bagian mana yang salah', async () => {
    // Arrange
    login.mockRejectedValue(new ApiError(401, 'INVALID_CREDENTIALS', 'user not found in db'));
    const user = await openAndFill();

    // Act
    await user.press(submit());

    // Assert
    expect(screen.getByText(/email atau password/i)).toBeOnTheScreen();
    expect(screen.queryByText(/user not found/)).not.toBeOnTheScreen();
    expect(screen.queryByText('Gagal masuk')).not.toBeOnTheScreen();
  });

  it('menghapus error setelah password diubah', async () => {
    // Arrange
    login.mockRejectedValue(new ApiError(401, 'INVALID_CREDENTIALS', 'x'));
    const user = await openAndFill();
    await user.press(submit());

    // Act
    await user.type(screen.getByLabelText('Password'), '1');

    // Assert
    expect(screen.queryByText(/email atau password/i)).not.toBeOnTheScreen();
  });

  it.each([
    { code: 'ACCOUNT_SUSPENDED', status: 403, title: 'Akun ditangguhkan' },
    { code: 'NETWORK_ERROR', status: 0, title: 'Gagal masuk' },
    { code: 'INTERNAL_SERVER_ERROR', status: 500, title: 'Gagal masuk' },
  ])('menampilkan banner "$title" untuk $code dan tombol bisa dipakai lagi', async ({ code, status, title }) => {
    // Arrange
    login.mockRejectedValue(new ApiError(status, code, 'x'));
    const user = await openAndFill();

    // Act
    await user.press(submit());

    // Assert
    expect(screen.getByText(title)).toBeOnTheScreen();
    expect(submit()).toBeEnabled();
  });

  it('tidak mengirim dua kali selama permintaan berjalan', async () => {
    // Arrange
    login.mockReturnValue(new Promise(() => {}));
    const user = await openAndFill();
    const target = submit();
    await user.press(target);

    // Act
    await user.press(target);

    // Assert
    expect(login).toHaveBeenCalledTimes(1);
  });
});
