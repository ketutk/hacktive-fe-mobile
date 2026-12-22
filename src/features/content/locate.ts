/**
 * Mencari posisi pengguna sekali, atas permintaan pengguna. Murni: API lokasi disuntikkan, jadi bisa diuji di Node.
 * Hasilnya hanya dikembalikan ke layar; tidak disimpan, dicatat ke log, atau dikirim ke mana pun.
 */
import type { GeoPosition } from './types';

export type LocateResult =
  | { status: 'ok'; position: GeoPosition }
  /** `canAskAgain: false` = sistem tidak akan menampilkan dialog izin lagi; hanya bisa lewat Pengaturan HP. */
  | { status: 'denied'; canAskAgain: boolean }
  /** Layanan lokasi HP dimatikan. */
  | { status: 'off' }
  /** Izin ada, tetapi posisi tidak didapat (tanpa sinyal, melewati batas waktu). */
  | { status: 'failed' };

export interface LocationApi {
  requestPermission(): Promise<{ granted: boolean; canAskAgain: boolean }>;
  servicesEnabled(): Promise<boolean>;
  /** Posisi terakhir yang masih baru, atau `null`. */
  lastKnown(): Promise<GeoPosition | null>;
  current(): Promise<GeoPosition>;
}

export const LOCATE_TIMEOUT_MS = 10_000;

export async function locateUser(api: LocationApi, timeoutMs = LOCATE_TIMEOUT_MS): Promise<LocateResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const permission = await api.requestPermission();
    if (!permission.granted) return { status: 'denied', canAskAgain: permission.canAskAgain };
    if (!(await api.servicesEnabled())) return { status: 'off' };
    // Batas waktu hanya untuk pencarian posisi: pengguna boleh lama membaca dialog izin.
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), timeoutMs);
    });
    const find = async () => (await api.lastKnown()) ?? (await api.current());
    const found = await Promise.race([find(), timeout]);
    return found ? { status: 'ok', position: { latitude: found.latitude, longitude: found.longitude } } : { status: 'failed' };
  } catch {
    return { status: 'failed' };
  } finally {
    clearTimeout(timer);
  }
}
