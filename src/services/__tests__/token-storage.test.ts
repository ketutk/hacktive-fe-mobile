import * as Device from 'expo-device';
import * as SecureStore from 'expo-secure-store';
import { tokenStorage } from '../token-storage';

describe('tokenStorage', () => {
  it('clearSession menghapus token dan pemilik sesi, tetapi menyimpan perangkat dan kunci app', async () => {
    // Arrange
    const deviceId = await tokenStorage.getOrCreateDeviceId();
    await tokenStorage.setTokens('a1', 'r1');
    await tokenStorage.setSessionUserId(1);
    await tokenStorage.setAppLockEnabled(1, true);

    // Act
    await tokenStorage.clearSession();

    // Assert
    expect(await tokenStorage.getAccessToken()).toBeNull();
    expect(await tokenStorage.getRefreshToken()).toBeNull();
    expect(await tokenStorage.getSessionUserId()).toBeNull();
    expect(await tokenStorage.getOrCreateDeviceId()).toBe(deviceId);
    expect(await tokenStorage.getAppLockEnabled(1)).toBe(true);
  });

  it('menyimpan token hanya untuk perangkat ini saat layar tidak terkunci', async () => {
    // Arrange
    const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
    const save = jest.spyOn(SecureStore, 'setItemAsync');

    // Act
    await tokenStorage.setTokens('a1', 'r1');

    // Assert
    expect(save).toHaveBeenCalledWith('subsync_access_token', 'a1', options);
    expect(save).toHaveBeenCalledWith('subsync_refresh_token', 'r1', options);
  });

  it('membuat deviceId sekali lalu memakai yang sama', async () => {
    // Arrange
    const first = await tokenStorage.getOrCreateDeviceId();

    // Act
    const second = await tokenStorage.getOrCreateDeviceId();

    // Assert
    expect(first).toMatch(/^wondr-(ios|android)-.+/);
    expect(second).toBe(first);
  });

  it('memisahkan kunci app per nasabah', async () => {
    // Arrange
    await tokenStorage.setAppLockEnabled(1, true);

    // Act
    const other = await tokenStorage.getAppLockEnabled(2);

    // Assert
    expect(other).toBe(false);
  });

  it('memakai kunci app versi lama selama nasabah belum memilih sendiri', async () => {
    // Arrange
    await SecureStore.setItemAsync('subsync_app_lock_enabled', 'true');
    await tokenStorage.setAppLockEnabled(1, false);

    // Act
    const [chosen, unset] = [await tokenStorage.getAppLockEnabled(1), await tokenStorage.getAppLockEnabled(2)];

    // Assert
    expect(chosen).toBe(false);
    expect(unset).toBe(true);
  });

  it.each(['abc', '0', '-1', '1.5'])('mengabaikan ID pemilik sesi yang rusak: %s', async (raw) => {
    // Arrange
    await SecureStore.setItemAsync('subsync_session_user_id', raw);

    // Act
    const userId = await tokenStorage.getSessionUserId();

    // Assert
    expect(userId).toBeNull();
  });

  it('menghapus ID token push saat diisi null', async () => {
    // Arrange
    await tokenStorage.setPushDeviceTokenId(9);

    // Act
    await tokenStorage.setPushDeviceTokenId(null);

    // Assert
    expect(await tokenStorage.getPushDeviceTokenId()).toBeNull();
  });

  it('menghapus preferensi saat diisi null', async () => {
    // Arrange
    await tokenStorage.setPref('contoh', '1');

    // Act
    await tokenStorage.setPref('contoh', null);

    // Assert
    expect(await tokenStorage.getPref('contoh')).toBeNull();
  });

  it('membatasi label perangkat sampai 150 karakter', () => {
    // Arrange
    jest.replaceProperty(Device, 'modelName', 'X'.repeat(300));

    // Act
    const label = tokenStorage.getDeviceInfoLabel();

    // Assert
    expect(label).toHaveLength(150);
    jest.restoreAllMocks();
  });
});
