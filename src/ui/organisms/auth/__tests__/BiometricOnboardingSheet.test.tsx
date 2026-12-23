import { act, screen, userEvent } from '@testing-library/react-native';
import { BiometricError, biometricGate } from '../../../../services/biometric-gate';
import { useAuthStore } from '../../../../stores/auth.store';
import { startMockApp, stopMockApp } from '../../../../test-utils/mock-app';
import { renderWithProviders } from '../../../../test-utils/render';
import { BiometricOnboardingSheet } from '../BiometricOnboardingSheet';

const actions = { setAppLock: jest.fn(async () => {}), completeBiometricOnboarding: jest.fn(async () => {}), dismissBiometricOnboarding: jest.fn() };
const button = (name: string) => screen.getByRole('button', { name });

async function open() {
  await renderWithProviders(<BiometricOnboardingSheet />);
  return userEvent.setup();
}

beforeEach(() => {
  startMockApp();
  Object.values(actions).forEach((fn) => fn.mockClear());
  useAuthStore.setState({ needsBiometricOnboarding: true, ...actions });
  jest.spyOn(biometricGate, 'signingSimulated').mockReturnValue(false);
  jest.spyOn(biometricGate, 'canUnlock').mockResolvedValue(true);
  jest.spyOn(biometricGate, 'enrollDevice').mockResolvedValue();
});
afterEach(stopMockApp);

describe('BiometricOnboardingSheet', () => {
  it('tidak tampil untuk nasabah yang sudah melewati tawaran', async () => {
    // Arrange
    useAuthStore.setState({ needsBiometricOnboarding: false });

    // Act
    await open();

    // Assert
    expect(screen.queryByRole('button', { name: 'Nanti saja' })).not.toBeOnTheScreen();
  });

  it('menyalakan kunci app saat biometrik siap', async () => {
    // Arrange
    const user = await open();

    // Act
    await user.press(button('Aktifkan Face ID'));

    // Assert
    expect(actions.setAppLock).toHaveBeenCalledWith(true);
    expect(button('Daftarkan sekarang')).toBeOnTheScreen();
  });

  it('tidak menyalakan kunci app saat HP belum punya biometrik', async () => {
    // Arrange
    jest.mocked(biometricGate.canUnlock).mockResolvedValue(false);
    const user = await open();

    // Act
    await user.press(button('Aktifkan Face ID'));

    // Assert
    expect(actions.setAppLock).toHaveBeenCalledWith(false);
    expect(screen.getByText('Face ID belum tersedia')).toBeOnTheScreen();
  });

  it('menawarkan lagi di login berikutnya saat biometrik belum tersedia', async () => {
    // Arrange
    jest.mocked(biometricGate.canUnlock).mockResolvedValue(false);
    const user = await open();
    await user.press(button('Aktifkan Face ID'));

    // Act
    await user.press(button('Mengerti'));

    // Assert
    expect(actions.dismissBiometricOnboarding).toHaveBeenCalledTimes(1);
    expect(actions.completeBiometricOnboarding).not.toHaveBeenCalled();
  });

  it('mendaftarkan kunci perangkat lalu menutup tawaran', async () => {
    // Arrange
    const user = await open();
    await user.press(button('Nanti saja'));

    // Act
    await user.press(button('Daftarkan sekarang'));

    // Assert
    expect(biometricGate.enrollDevice).toHaveBeenCalledWith(1);
    expect(actions.completeBiometricOnboarding).toHaveBeenCalledTimes(1);
  });

  it('tetap terbuka dengan pesan error saat pendaftaran gagal', async () => {
    // Arrange
    jest.mocked(biometricGate.enrollDevice).mockRejectedValue(new BiometricError('unavailable', 'Sensor bermasalah'));
    const user = await open();
    await user.press(button('Nanti saja'));

    // Act
    await user.press(button('Daftarkan sekarang'));
    await act(async () => jest.advanceTimersByTime(10));

    // Assert
    expect(screen.getByText('Sensor bermasalah')).toBeOnTheScreen();
    expect(actions.completeBiometricOnboarding).not.toHaveBeenCalled();
    expect(button('Daftarkan sekarang')).toBeOnTheScreen();
  });
});
