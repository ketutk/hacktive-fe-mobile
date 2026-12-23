import * as LocalAuthentication from 'expo-local-authentication';
import { NativeModules } from 'react-native';
import { biometricsApi } from '../../api/biometrics.api';
import { ApiError } from '../../api/errors';
import { biometricService, normalizePublicKeyToSpkiBase64, normalizeSignatureBase64 } from '../biometric.service';
import { tokenStorage } from '../token-storage';

const mockSensor = {
  isSensorAvailable: jest.fn(),
  biometricKeysExist: jest.fn(),
  createKeys: jest.fn(),
  createSignature: jest.fn(),
  deleteKeys: jest.fn(),
};

jest.mock('react-native-biometrics', () => ({ __esModule: true, default: jest.fn(() => mockSensor) }));
jest.mock('../../api/biometrics.api', () => ({ biometricsApi: { enroll: jest.fn(), requestChallenge: jest.fn(), revoke: jest.fn(), verify: jest.fn() } }));

const api = jest.mocked(biometricsApi);

beforeEach(() => {
  Object.values(mockSensor).forEach((fn) => fn.mockReset());
  Object.values(api).forEach((fn) => fn.mockReset());
  NativeModules.ReactNativeBiometrics = {};
  mockSensor.isSensorAvailable.mockResolvedValue({ available: true });
  mockSensor.biometricKeysExist.mockResolvedValue({ keysExist: true });
});

describe('normalisasi kunci dan tanda tangan', () => {
  it('menambahkan awalan SPKI pada kunci RSA PKCS#1 dari iOS', () => {
    // Arrange
    const pkcs1 = 'MIIBCgKCAQEAabc\n def';

    // Act
    const result = normalizePublicKeyToSpkiBase64(pkcs1);

    // Assert
    expect(result).toBe('MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAabcdef');
  });

  it('tidak menggandakan awalan pada kunci yang sudah SPKI', () => {
    // Arrange
    const spki = 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8Aabc';

    // Act
    const result = normalizePublicKeyToSpkiBase64(`${spki}\n`);

    // Assert
    expect(result).toBe(spki);
  });

  it('membuang baris baru dari tanda tangan Android', () => {
    // Arrange
    const raw = 'abc\ndef\r\n ghi=';

    // Act
    const result = normalizeSignatureBase64(raw);

    // Assert
    expect(result).toBe('abcdefghi=');
  });
});

describe('enrollDevice', () => {
  it('mendaftarkan kunci publik ke server lalu mencatat pemiliknya', async () => {
    // Arrange
    mockSensor.createKeys.mockResolvedValue({ publicKey: 'MFkwEwYHabc' });
    api.enroll.mockResolvedValue({ biometricId: 5, deviceId: 'd1', isActive: true });

    // Act
    const result = await biometricService.enrollDevice(1);

    // Assert
    expect(api.enroll).toHaveBeenCalledWith(await tokenStorage.getOrCreateDeviceId(), 'MFkwEwYHabc');
    expect(result.biometricId).toBe(5);
    expect(await tokenStorage.getBiometricEnrolledUserId()).toBe(1);
  });

  it('tidak mencatat pemilik saat server menolak pendaftaran', async () => {
    // Arrange
    mockSensor.createKeys.mockResolvedValue({ publicKey: 'MFkwEwYHabc' });
    api.enroll.mockRejectedValue(new ApiError(400, 'INVALID_PUBLIC_KEY', 'x'));

    // Act
    const attempt = biometricService.enrollDevice(1);

    // Assert
    await expect(attempt).rejects.toMatchObject({ code: 'INVALID_PUBLIC_KEY' });
    expect(await tokenStorage.getBiometricEnrolledUserId()).toBeNull();
  });

  it('tidak membuat kunci saat sensor tidak tersedia', async () => {
    // Arrange
    mockSensor.isSensorAvailable.mockResolvedValue({ available: false, error: 'BIOMETRIC_ERROR_NONE_ENROLLED' });

    // Act
    const attempt = biometricService.enrollDevice(1);

    // Assert
    await expect(attempt).rejects.toThrow('BIOMETRIC_ERROR_NONE_ENROLLED');
    expect(mockSensor.createKeys).not.toHaveBeenCalled();
  });
});

describe('signChallengeForMandate', () => {
  it('menandatangani challenge dari server', async () => {
    // Arrange
    await tokenStorage.setBiometricEnrolledUserId(1);
    api.requestChallenge.mockResolvedValue({ challenge: 'c-123', expiresInSeconds: 60 });
    mockSensor.createSignature.mockResolvedValue({ success: true, signature: 'ab\ncd' });

    // Act
    const result = await biometricService.signChallengeForMandate('Verifikasi', 1);

    // Assert
    expect(mockSensor.createSignature).toHaveBeenCalledWith(expect.objectContaining({ payload: 'c-123' }));
    expect(result).toMatchObject({ challenge: 'c-123', signature: 'abcd' });
  });

  it('tidak memakai kunci milik nasabah lain', async () => {
    // Arrange
    await tokenStorage.setBiometricEnrolledUserId(2);

    // Act
    const attempt = biometricService.signChallengeForMandate('Verifikasi', 1);

    // Assert
    await expect(attempt).rejects.toThrow('not enrolled');
    expect(api.requestChallenge).not.toHaveBeenCalled();
  });

  it('gagal saat nasabah membatalkan dialog sensor', async () => {
    // Arrange
    await tokenStorage.setBiometricEnrolledUserId(1);
    api.requestChallenge.mockResolvedValue({ challenge: 'c-123', expiresInSeconds: 60 });
    mockSensor.createSignature.mockResolvedValue({ success: false });

    // Act
    const attempt = biometricService.signChallengeForMandate('Verifikasi', 1);

    // Assert
    await expect(attempt).rejects.toThrow(/cancelled/);
  });
});

describe('disableBiometrics', () => {
  it('tetap menghapus kunci perangkat saat server sudah tidak mengenalnya', async () => {
    // Arrange
    await tokenStorage.setBiometricEnrolledUserId(1);
    api.revoke.mockRejectedValue(new ApiError(404, 'BIOMETRIC_DEVICE_NOT_FOUND', 'x'));

    // Act
    await biometricService.disableBiometrics();

    // Assert
    expect(mockSensor.deleteKeys).toHaveBeenCalledTimes(1);
    expect(await tokenStorage.getBiometricEnrolledUserId()).toBeNull();
  });

  it('mempertahankan kunci saat pencabutan gagal karena koneksi', async () => {
    // Arrange
    api.revoke.mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', 'x'));

    // Act
    const attempt = biometricService.disableBiometrics();

    // Assert
    await expect(attempt).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
    expect(mockSensor.deleteKeys).not.toHaveBeenCalled();
  });
});

describe('promptLocalAppUnlock', () => {
  it('langsung gagal tanpa membuka dialog saat biometrik belum didaftarkan di HP', async () => {
    // Arrange
    jest.spyOn(LocalAuthentication, 'hasHardwareAsync').mockResolvedValue(true);
    jest.spyOn(LocalAuthentication, 'isEnrolledAsync').mockResolvedValue(false);
    jest.spyOn(LocalAuthentication, 'supportedAuthenticationTypesAsync').mockResolvedValue([]);
    const prompt = jest.spyOn(LocalAuthentication, 'authenticateAsync');

    // Act
    const result = await biometricService.promptLocalAppUnlock('Buka');

    // Assert
    expect(result).toBe(false);
    expect(prompt).not.toHaveBeenCalled();
  });
});
