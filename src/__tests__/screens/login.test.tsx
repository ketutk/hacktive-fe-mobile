import { screen, userEvent, waitFor } from '@testing-library/react-native';
import LoginScreen from '../../../app/(auth)/login';
import { ApiError } from '../../api/errors';
import { biometricGate } from '../../services/biometric-gate';
import { useAuthStore } from '../../stores/auth.store';
import { startMockApp, stopMockApp } from '../../test-utils/mock-app';
import { renderWithProviders } from '../../test-utils/render';
import { router } from '../../test-utils/router';

jest.mock('expo-router', () => jest.requireActual('../../test-utils/router').expoRouterMock);

const unlock = jest.fn<Promise<boolean>, []>();
const fallback = jest.fn(async () => {});
const button = (name: string) => screen.getByRole('button', { name });

async function open(isLocked: boolean) {
  useAuthStore.setState({ user: null, isLocked, unlockWithBiometrics: unlock, unlockFallbackToPassword: fallback });
  await renderWithProviders(<LoginScreen />);
  return userEvent.setup();
}

beforeEach(() => {
  startMockApp();
  unlock.mockReset();
  fallback.mockClear();
  jest.spyOn(biometricGate, 'unlockSimulated').mockReturnValue(false);
  jest.spyOn(biometricGate, 'canUnlock').mockResolvedValue(true);
});
afterEach(stopMockApp);

describe('LoginScreen', () => {
  it('membuka form email saat belum ada sesi tersimpan', async () => {
    // Arrange
    const user = await open(false);

    // Act
    await user.press(screen.getByTestId('login-button'));

    // Assert
    expect(router.push).toHaveBeenCalledWith('/(auth)/login-form');
    expect(unlock).not.toHaveBeenCalled();
  });

  it('membuka kunci dengan biometrik saat app terkunci', async () => {
    // Arrange
    unlock.mockResolvedValue(true);
    const user = await open(true);

    // Act
    await user.press(screen.getByTestId('login-button'));

    // Assert
    expect(unlock).toHaveBeenCalledTimes(1);
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.queryByText(/tidak dikenali/)).not.toBeOnTheScreen();
  });

  it('menawarkan coba lagi saat biometrik tidak dikenali', async () => {
    // Arrange
    unlock.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const user = await open(true);
    await user.press(screen.getByTestId('login-button'));

    // Act
    await user.press(button('Coba lagi'));

    // Assert
    expect(unlock).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('Face ID tidak dikenali')).not.toBeOnTheScreen();
  });

  it('tidak menawarkan coba lagi saat biometrik belum tersedia di HP', async () => {
    // Arrange
    unlock.mockResolvedValue(false);
    jest.mocked(biometricGate.canUnlock).mockResolvedValue(false);
    const user = await open(true);

    // Act
    await user.press(screen.getByTestId('login-button'));

    // Assert
    expect(await screen.findByText('Face ID belum tersedia')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Coba lagi' })).not.toBeOnTheScreen();
  });

  it('mengakhiri sesi terkunci sebelum membuka form email', async () => {
    // Arrange
    unlock.mockResolvedValue(false);
    const user = await open(true);
    await user.press(screen.getByTestId('login-button'));

    // Act
    await user.press(button('Masuk dengan email'));

    // Assert
    expect(fallback).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith('/(auth)/login-form');
  });

  it('memberi tahu gangguan koneksi tanpa menyebut biometrik gagal', async () => {
    // Arrange
    unlock.mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', 'x'));
    const user = await open(true);

    // Act
    await user.press(screen.getByTestId('login-button'));

    // Assert
    await waitFor(() => expect(screen.getByText(/koneksi/i)).toBeOnTheScreen());
    expect(screen.queryByText(/tidak dikenali/)).not.toBeOnTheScreen();
  });

  it('Pusat Bantuan bisa dibuka tanpa masuk', async () => {
    // Arrange
    const user = await open(false);

    // Act
    await user.press(button('Pusat Bantuan'));

    // Assert
    expect(router.push).toHaveBeenCalledWith('/help');
  });
});
