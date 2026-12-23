import * as LocalAuthentication from 'expo-local-authentication';
import { ApiError } from '../../api/errors';
import { biometricGate } from '../biometric-gate';
import { biometricService } from '../biometric.service';
import { tokenStorage } from '../token-storage';

// Mode API: biometrik asli dipakai, bukan simulasi.
jest.mock('../../data/config', () => ({ ...jest.requireActual('../../data/config'), isMock: () => false }));
jest.mock('../biometric.service', () => ({
  isNativeBiometricsSupported: () => true,
  biometricService: {
    hasLocalKeys: jest.fn(),
    enrollDevice: jest.fn(),
    signChallengeForMandate: jest.fn(),
    checkLocalAuthAvailability: jest.fn(),
    promptLocalAppUnlock: jest.fn(),
  },
}));

const service = jest.mocked(biometricService);
const payload = { deviceId: 'd1', challenge: 'c1', signature: 's1' };

beforeEach(async () => {
  jest.resetAllMocks();
  await tokenStorage.setBiometricEnrolledUserId(1);
  service.hasLocalKeys.mockResolvedValue(true);
});

describe('biometricGate.isDeviceEnrolled', () => {
  it('mengenali nasabah yang kuncinya terdaftar di perangkat ini', async () => {
    // Arrange
    const userId = 1;

    // Act
    const enrolled = await biometricGate.isDeviceEnrolled(userId);

    // Assert
    expect(enrolled).toBe(true);
  });

  it('menolak nasabah lain walau perangkat menyimpan kunci', async () => {
    // Arrange
    const otherUserId = 2;

    // Act
    const enrolled = await biometricGate.isDeviceEnrolled(otherUserId);

    // Assert
    expect(enrolled).toBe(false);
  });

  it('menolak saat kunci perangkat sudah hilang', async () => {
    // Arrange
    service.hasLocalKeys.mockResolvedValue(false);

    // Act
    const enrolled = await biometricGate.isDeviceEnrolled(1);

    // Assert
    expect(enrolled).toBe(false);
  });
});

describe('biometricGate.signMandate', () => {
  it('mengembalikan tanda tangan untuk membuat mandat', async () => {
    // Arrange
    service.signChallengeForMandate.mockResolvedValue(payload);

    // Act
    const result = await biometricGate.signMandate(1);

    // Assert
    expect(result).toEqual(payload);
  });

  it('melempar not_enrolled tanpa membuka sensor saat perangkat belum terdaftar', async () => {
    // Arrange
    await tokenStorage.setBiometricEnrolledUserId(null);

    // Act
    const attempt = biometricGate.signMandate(1);

    // Assert
    await expect(attempt).rejects.toMatchObject({ name: 'BiometricError', kind: 'not_enrolled' });
    expect(service.signChallengeForMandate).not.toHaveBeenCalled();
  });

  it.each([
    { pesan: 'User cancellation', kind: 'cancelled' },
    { pesan: 'Biometric authentication was cancelled', kind: 'cancelled' },
    { pesan: 'Too many attempts', kind: 'failed' },
  ])('membedakan "$pesan" sebagai $kind', async ({ pesan, kind }) => {
    // Arrange
    service.signChallengeForMandate.mockRejectedValue(new Error(pesan));

    // Act
    const attempt = biometricGate.signMandate(1);

    // Assert
    await expect(attempt).rejects.toMatchObject({ name: 'BiometricError', kind });
  });

  it('meneruskan gangguan jaringan apa adanya, bukan sebagai biometrik gagal', async () => {
    // Arrange
    const offline = new ApiError(0, 'NETWORK_ERROR', 'offline');
    service.signChallengeForMandate.mockRejectedValue(offline);

    // Act
    const attempt = biometricGate.signMandate(1);

    // Assert
    await expect(attempt).rejects.toBe(offline);
    expect(service.enrollDevice).not.toHaveBeenCalled();
  });

  it('mendaftar ulang lalu mencoba sekali lagi saat server tidak mengenal perangkat', async () => {
    // Arrange
    service.signChallengeForMandate.mockRejectedValueOnce(new ApiError(404, 'BIOMETRIC_DEVICE_NOT_FOUND', 'x')).mockResolvedValueOnce(payload);

    // Act
    const result = await biometricGate.signMandate(1);

    // Assert
    expect(result).toEqual(payload);
    expect(service.enrollDevice).toHaveBeenCalledTimes(1);
  });

  it('berhenti setelah satu kali percobaan ulang', async () => {
    // Arrange
    service.signChallengeForMandate.mockRejectedValue(new ApiError(404, 'BIOMETRIC_DEVICE_NOT_FOUND', 'x'));

    // Act
    const attempt = biometricGate.signMandate(1);

    // Assert
    await expect(attempt).rejects.toMatchObject({ code: 'BIOMETRIC_DEVICE_NOT_FOUND' });
    expect(service.signChallengeForMandate).toHaveBeenCalledTimes(2);
  });
});

describe('biometricGate: buka kunci dan pendaftaran', () => {
  it.each([
    { hasHardware: true, isEnrolled: true, expected: true },
    { hasHardware: true, isEnrolled: false, expected: false },
    { hasHardware: false, isEnrolled: false, expected: false },
  ])('canUnlock = $expected saat sensor=$hasHardware dan terdaftar=$isEnrolled', async ({ hasHardware, isEnrolled, expected }) => {
    // Arrange
    service.checkLocalAuthAvailability.mockResolvedValue({ hasHardware, isEnrolled, supportedTypes: [] });

    // Act
    const result = await biometricGate.canUnlock();

    // Assert
    expect(result).toBe(expected);
  });

  it('unlockApp mengikuti hasil verifikasi perangkat', async () => {
    // Arrange
    service.promptLocalAppUnlock.mockResolvedValue(false);

    // Act
    const result = await biometricGate.unlockApp();

    // Assert
    expect(result).toBe(false);
  });

  it('enrollDevice melaporkan kegagalan sebagai biometrik tidak tersedia', async () => {
    // Arrange
    service.enrollDevice.mockRejectedValue(new Error('Sensor off'));

    // Act
    const attempt = biometricGate.enrollDevice(1);

    // Assert
    await expect(attempt).rejects.toMatchObject({ kind: 'unavailable', message: 'Sensor off' });
  });

  it('PIN tidak didukung untuk mandat di mode API', () => {
    // Arrange
    const gate = biometricGate;

    // Act
    const supported = gate.pinSupported();

    // Assert
    expect(supported).toBe(false);
  });
});

describe('biometricGate.prepare', () => {
  // prepare() menyalakan batas waktu 1,5 detik; jam palsu mencegah timer tersisa setelah test.
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('memakai Touch ID di iPhone tanpa Face ID', async () => {
    // Arrange
    jest.spyOn(LocalAuthentication, 'supportedAuthenticationTypesAsync').mockResolvedValue([LocalAuthentication.AuthenticationType.FINGERPRINT]);

    // Act
    await biometricGate.prepare();

    // Assert
    expect(biometricGate.label()).toBe('Touch ID');
    expect(biometricGate.icon()).toBe('fingerprint');
  });
});
