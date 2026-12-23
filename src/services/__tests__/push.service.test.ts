import * as Notifications from 'expo-notifications';
import { ApiError } from '../../api/errors';
import { repos } from '../../data';
import { ensurePushPermission, forgetPushToken, registerPushToken, unregisterPushToken } from '../push.service';
import { tokenStorage } from '../token-storage';

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
  unregisterForNotificationsAsync: jest.fn(),
  AndroidImportance: { HIGH: 4 },
}));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: { eas: { projectId: 'proyek-1' } } } } }));
jest.mock('../../data', () => ({ repos: { notifications: { registerDeviceToken: jest.fn(), deactivateDeviceToken: jest.fn() } } }));

const push = jest.mocked(Notifications);
const api = jest.mocked(repos.notifications);
const permission = (granted: boolean, canAskAgain = true) => ({ granted, canAskAgain }) as Notifications.NotificationPermissionsStatus;

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  push.getPermissionsAsync.mockResolvedValue(permission(true));
  push.getExpoPushTokenAsync.mockResolvedValue({ type: 'expo', data: 'ExponentPushToken[x]' });
  api.registerDeviceToken.mockResolvedValue({ deviceTokenId: 9 } as Awaited<ReturnType<typeof api.registerDeviceToken>>);
});

describe('ensurePushPermission', () => {
  it('menampilkan dialog izin hanya sekali per instalasi', async () => {
    // Arrange
    push.getPermissionsAsync.mockResolvedValue(permission(false));
    push.requestPermissionsAsync.mockResolvedValue(permission(false));
    await ensurePushPermission();

    // Act
    const second = await ensurePushPermission();

    // Assert
    expect(second).toBe(false);
    expect(push.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });

  it('tidak menampilkan dialog saat sistem melarang bertanya lagi', async () => {
    // Arrange
    push.getPermissionsAsync.mockResolvedValue(permission(false, false));

    // Act
    const result = await ensurePushPermission();

    // Assert
    expect(result).toBe(false);
    expect(push.requestPermissionsAsync).not.toHaveBeenCalled();
  });
});

describe('registerPushToken', () => {
  it('mendaftarkan token dan menyimpan ID-nya untuk logout', async () => {
    // Arrange
    const deviceId = await tokenStorage.getOrCreateDeviceId();

    // Act
    const result = await registerPushToken();

    // Assert
    expect(result).toBe('registered');
    expect(api.registerDeviceToken).toHaveBeenCalledWith(expect.objectContaining({ deviceId, expoPushToken: 'ExponentPushToken[x]' }));
    expect(await tokenStorage.getPushDeviceTokenId()).toBe(9);
  });

  it('tidak meminta token saat izin ditolak', async () => {
    // Arrange
    push.getPermissionsAsync.mockResolvedValue(permission(false, false));

    // Act
    const result = await registerPushToken();

    // Assert
    expect(result).toBe('denied');
    expect(push.getExpoPushTokenAsync).not.toHaveBeenCalled();
  });

  it('melaporkan unavailable saat FCM/APNs belum dikonfigurasi', async () => {
    // Arrange
    push.getExpoPushTokenAsync.mockRejectedValue(new Error('Default FirebaseApp is not initialized'));

    // Act
    const result = await registerPushToken();

    // Assert
    expect(result).toBe('unavailable');
    expect(api.registerDeviceToken).not.toHaveBeenCalled();
  });

  it('melaporkan error tanpa menyimpan ID saat server gagal', async () => {
    // Arrange
    api.registerDeviceToken.mockRejectedValue(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'x'));

    // Act
    const result = await registerPushToken();

    // Assert
    expect(result).toBe('error');
    expect(await tokenStorage.getPushDeviceTokenId()).toBeNull();
  });
});

describe('unregisterPushToken', () => {
  it('menonaktifkan token di server dengan batas waktu 5 detik', async () => {
    // Arrange
    await tokenStorage.setPushDeviceTokenId(9);

    // Act
    await unregisterPushToken();

    // Assert
    expect(api.deactivateDeviceToken).toHaveBeenCalledWith(9, { timeoutMs: 5000 });
    expect(await tokenStorage.getPushDeviceTokenId()).toBeNull();
    expect(push.unregisterForNotificationsAsync).not.toHaveBeenCalled();
  });

  it('mencabut token di HP saat server gagal dihubungi', async () => {
    // Arrange
    await tokenStorage.setPushDeviceTokenId(9);
    api.deactivateDeviceToken.mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', 'x'));

    // Act
    await unregisterPushToken();

    // Assert
    expect(push.unregisterForNotificationsAsync).toHaveBeenCalledTimes(1);
    expect(await tokenStorage.getPushDeviceTokenId()).toBeNull();
  });
});

describe('forgetPushToken', () => {
  it('tidak melakukan apa pun saat HP ini tidak punya token terdaftar', async () => {
    // Arrange
    await tokenStorage.setPushDeviceTokenId(null);

    // Act
    await forgetPushToken();

    // Assert
    expect(push.unregisterForNotificationsAsync).not.toHaveBeenCalled();
  });

  it('tidak melempar error saat pencabutan di HP gagal', async () => {
    // Arrange
    await tokenStorage.setPushDeviceTokenId(9);
    push.unregisterForNotificationsAsync.mockRejectedValue(new Error('no FCM'));

    // Act
    const attempt = forgetPushToken();

    // Assert
    await expect(attempt).resolves.toBeUndefined();
  });
});
