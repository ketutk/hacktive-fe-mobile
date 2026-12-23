/**
 * I-12 Push notification (expo-notifications).
 *
 * - Token Expo didaftarkan ke BE (`PUT /notifications/device-tokens`) setelah login dan izin diberikan.
 *   Tanpa konfigurasi FCM (Android) / APNs (iOS), token tidak bisa diambil: status `unavailable`,
 *   app tetap berjalan dan inbox tetap menjadi sumber notifikasi.
 * - Logout menonaktifkan token (`DELETE /notifications/device-tokens/:id`).
 * - Sengaja **tanpa** background task / headless handler: semua kode push berjalan di konteks JS app,
 *   jadi refresh token tetap lewat single-flight `inFlightRefresh` di `src/api/client.ts`. BE (PR #12)
 *   mencabut semua sesi perangkat bila refresh token lama dipakai ulang (lihat backlog I-12).
 */
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { repos } from '../data';
import { tokenStorage } from './token-storage';

/** Sama dengan `mapCategoryToAndroidChannelId` di BE. */
export const ANDROID_CHANNELS = [
  { id: 'subsync-alerts', name: 'Pengingat & peringatan langganan' },
  { id: 'subsync-transactions', name: 'Hasil debet & struk' },
  { id: 'default', name: 'Info lainnya' },
] as const;

export type PushRegistration = 'registered' | 'denied' | 'unavailable' | 'error';

let handlerConfigured = false;

/** Notifikasi yang datang saat app terbuka tetap tampil sebagai banner. Aman dipanggil berkali-kali. */
export async function configurePush(): Promise<void> {
  if (Platform.OS === 'web') return;
  if (!handlerConfigured) {
    handlerConfigured = true;
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  }
  if (Platform.OS === 'android') {
    // Channel harus ada sebelum izin diminta (Android 13+) dan sebelum push dengan channelId BE tiba.
    await Promise.all(
      ANDROID_CHANNELS.map((c) =>
        Notifications.setNotificationChannelAsync(c.id, {
          name: c.name,
          importance: Notifications.AndroidImportance.HIGH,
          enableVibrate: true,
          vibrationPattern: [0, 250, 250, 250],
          lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
          showBadge: true,
        })
      )
    );
  }
}

const PERMISSION_ASKED_PREF = 'push_permission_asked';

/**
 * Mengembalikan `true` bila notifikasi boleh tampil. Dialog sistem hanya ditampilkan sekali per
 * instalasi (`ask`), supaya nasabah yang memilih "Don't allow" tidak ditanya lagi setiap buka kunci.
 * Izin bisa diberikan belakangan lewat Pengaturan Android; registrasi berikutnya akan mengambilnya.
 */
export async function ensurePushPermission(ask = true): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!ask || !current.canAskAgain) return false;
  if (await tokenStorage.getPref(PERMISSION_ASKED_PREF)) return false;
  await tokenStorage.setPref(PERMISSION_ASKED_PREF, '1');
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

function easProjectId(): string | undefined {
  const fromExtra = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
  return fromExtra ?? Constants.easConfig?.projectId ?? undefined;
}

/**
 * Daftarkan token Expo perangkat ini untuk nasabah yang sedang login. BE meng-upsert per token,
 * jadi berganti akun di HP yang sama cukup mendaftar ulang (token pindah ke nasabah baru).
 */
export async function registerPushToken(): Promise<PushRegistration> {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return 'unavailable';
  await configurePush();
  if (!(await ensurePushPermission())) return 'denied';

  const projectId = easProjectId();
  if (!projectId) return 'unavailable';
  let expoPushToken: string;
  try {
    expoPushToken = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch (e) {
    // Android tanpa google-services.json (FCM) gagal di sini. Bukan error bagi nasabah.
    if (__DEV__) console.warn('[push] token Expo tidak tersedia:', e instanceof Error ? e.message : e);
    return 'unavailable';
  }

  try {
    const res = await repos.notifications.registerDeviceToken({
      deviceId: await tokenStorage.getOrCreateDeviceId(),
      expoPushToken,
      platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
      deviceName: tokenStorage.getDeviceInfoLabel().slice(0, 100),
    });
    await tokenStorage.setPushDeviceTokenId(res.deviceTokenId);
    if (__DEV__) console.log('[push] token terdaftar:', expoPushToken, 'id:', res.deviceTokenId);
    return 'registered';
  } catch (e) {
    if (__DEV__) console.warn('[push] gagal mendaftarkan token ke BE:', e instanceof Error ? e.message : e);
    return 'error';
  }
}

/**
 * Notifikasi HP sungguhan dari app sendiri (tanpa server push), dengan `data` berbentuk sama seperti
 * push BE. Untuk menguji ketukan → layar tujuan tanpa FCM, dan sebagai cadangan demo (menu dev).
 */
export async function scheduleLocalPush(
  content: { title: string; body: string; data: Record<string, unknown> },
  seconds: number,
  channelId: (typeof ANDROID_CHANNELS)[number]['id'] = 'subsync-alerts'
): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  await configurePush();
  // Menu dev: boleh menampilkan dialog izin lagi (Android masih mengizinkan sekali lagi).
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted && !(perm.canAskAgain && (await Notifications.requestPermissionsAsync()).granted)) return false;
  await Notifications.scheduleNotificationAsync({
    content: { ...content, sound: 'default' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId },
  });
  return true;
}

/** Batas waktu `DELETE` saat keluar, supaya tombol Keluar tidak menunggu 15 detik di jaringan lambat. */
const DEACTIVATE_TIMEOUT_MS = 5_000;

/**
 * Dipanggil saat logout / "Masuk dengan email", selagi sesi masih ada. Bila BE gagal dihubungi,
 * token dimatikan di sisi perangkat (`forgetPushToken`) supaya push nasabah ini tidak tampil lagi.
 */
export async function unregisterPushToken(): Promise<void> {
  const id = await tokenStorage.getPushDeviceTokenId();
  if (id === null) return;
  try {
    await repos.notifications.deactivateDeviceToken(id, { timeoutMs: DEACTIVATE_TIMEOUT_MS });
    await tokenStorage.setPushDeviceTokenId(null);
  } catch {
    await forgetPushToken();
  }
}

/**
 * Sesi berakhir tanpa logout (refresh token kedaluwarsa/dicabut): BE tidak bisa dipanggil lagi atas
 * nama nasabah ini, jadi token FCM/APNs perangkat dicabut. Push berikutnya ke token Expo lama ditolak
 * (`DeviceNotRegistered`) dan tidak tampil di layar kunci. Login berikutnya mendaftarkan token baru.
 */
export async function forgetPushToken(): Promise<void> {
  if ((await tokenStorage.getPushDeviceTokenId()) === null) return;
  await tokenStorage.setPushDeviceTokenId(null);
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return;
  try {
    await Notifications.unregisterForNotificationsAsync();
  } catch {
    // Tanpa FCM/APNs tidak ada yang perlu dicabut.
  }
}
