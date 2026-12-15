import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEYS = {
  ACCESS_TOKEN: 'subsync_access_token',
  REFRESH_TOKEN: 'subsync_refresh_token',
  DEVICE_ID: 'subsync_device_id',
  BIOMETRIC_ENROLLED_USER: 'subsync_bio_enrolled_user_id',
  /**
   * Lama: satu nilai untuk seluruh HP. Hanya dibaca sebagai cadangan dan tidak pernah ditulis lagi. Sengaja
   * tidak dihapus: nasabah yang memilih di build lama tidak ditawari ulang, jadi tanpa nilai ini kuncinya mati.
   */
  APP_LOCK_ENABLED: 'subsync_app_lock_enabled',
  /** userId pemilik sesi tersimpan, supaya kunci app nasabah itu diketahui sebelum `/auth/me`. */
  SESSION_USER: 'subsync_session_user_id',
  PUSH_TOKEN_ID: 'subsync_push_device_token_id',
} as const;

const SECURE_OPTS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, value);
    }
    return;
  }
  await SecureStore.setItemAsync(key, value, SECURE_OPTS);
}

async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(key);
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export const tokenStorage = {
  async getAccessToken(): Promise<string | null> {
    return getItem(KEYS.ACCESS_TOKEN);
  },

  async getRefreshToken(): Promise<string | null> {
    return getItem(KEYS.REFRESH_TOKEN);
  },

  async setTokens(accessToken: string, refreshToken: string): Promise<void> {
    await Promise.all([
      setItem(KEYS.ACCESS_TOKEN, accessToken),
      setItem(KEYS.REFRESH_TOKEN, refreshToken),
    ]);
  },

  async clearSession(): Promise<void> {
    await Promise.all([
      deleteItem(KEYS.ACCESS_TOKEN),
      deleteItem(KEYS.REFRESH_TOKEN),
      deleteItem(KEYS.SESSION_USER),
    ]);
    // DEVICE_ID dan pilihan kunci app per nasabah tetap disimpan antar-login.
  },

  /**
   * Returns a persistent per-install deviceId (3..100 chars) required by
   * /auth/biometrics/*.
   */
  async getOrCreateDeviceId(): Promise<string> {
    const existing = await getItem(KEYS.DEVICE_ID);
    if (existing) return existing;

    const prefix = Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web';
    const id = `wondr-${prefix}-${Crypto.randomUUID()}`;
    await setItem(KEYS.DEVICE_ID, id);
    return id;
  },

  getDeviceInfoLabel(): string {
    const model = Device.modelName ?? Device.deviceName ?? 'Unknown Device';
    const osLabel =
      Platform.OS === 'ios' ? 'iOS' : Platform.OS === 'android' ? 'Android' : 'Web';
    const os = `${osLabel} ${Device.osVersion ?? ''}`.trim();
    return `${model} (${os})`.slice(0, 150);
  },

  /** I-12: `deviceTokenId` dari `PUT /notifications/device-tokens`, untuk dinonaktifkan saat logout. */
  async getPushDeviceTokenId(): Promise<number | null> {
    const raw = await getItem(KEYS.PUSH_TOKEN_ID);
    const parsed = raw ? Number(raw) : NaN;
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  },

  async setPushDeviceTokenId(id: number | null): Promise<void> {
    if (id === null) await deleteItem(KEYS.PUSH_TOKEN_ID);
    else await setItem(KEYS.PUSH_TOKEN_ID, String(id));
  },

  async getBiometricEnrolledUserId(): Promise<number | null> {
    const raw = await getItem(KEYS.BIOMETRIC_ENROLLED_USER);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  },

  async setBiometricEnrolledUserId(userId: number | null): Promise<void> {
    if (userId === null) {
      await deleteItem(KEYS.BIOMETRIC_ENROLLED_USER);
      return;
    }
    await setItem(KEYS.BIOMETRIC_ENROLLED_USER, String(userId));
  },

  async getSessionUserId(): Promise<number | null> {
    const raw = await getItem(KEYS.SESSION_USER);
    const parsed = raw ? Number(raw) : NaN;
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  },

  async setSessionUserId(userId: number): Promise<void> {
    await setItem(KEYS.SESSION_USER, String(userId));
  },

  /**
   * Kunci app (buka dengan biometrik) milik nasabah `userId`. Pilihan satu nasabah tidak mengubah
   * nasabah lain di HP yang sama. Tanpa pilihan per nasabah (instalasi lama, atau pemilik sesi belum
   * diketahui), nilai lama untuk seluruh HP dipakai.
   */
  async getAppLockEnabled(userId: number | null): Promise<boolean> {
    const own = userId === null ? null : await getItem(`${KEYS.APP_LOCK_ENABLED}_u${userId}`);
    const raw = own ?? (await getItem(KEYS.APP_LOCK_ENABLED));
    return raw === 'true';
  },

  async setAppLockEnabled(userId: number, enabled: boolean): Promise<void> {
    await setItem(`${KEYS.APP_LOCK_ENABLED}_u${userId}`, enabled ? 'true' : 'false');
  },

  /** Preferensi kecil non-rahasia (mis. onboarding biometrik sudah ditawarkan). Nama: [A-Za-z0-9_]. */
  async getPref(name: string): Promise<string | null> {
    return getItem(`subsync_pref_${name}`);
  },

  async setPref(name: string, value: string | null): Promise<void> {
    if (value === null) {
      await deleteItem(`subsync_pref_${name}`);
      return;
    }
    await setItem(`subsync_pref_${name}`, value);
  },
};
