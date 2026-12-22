/**
 * Mencari posisi pengguna sekali, atas permintaan pengguna. Murni: API lokasi disuntikkan, jadi bisa diuji di Node.
 * Hasilnya hanya dikembalikan ke layar; tidak disimpan, dicatat ke log, atau dikirim ke mana pun.
 */
import type { GeoPosition } from './types';

export type LocateResult =
  /** `approximate`: sistem hanya memberi posisi kira-kira (mis. izin lokasi persis dimatikan). */
  | { status: 'ok'; position: GeoPosition; approximate: boolean }
  /** `canAskAgain: false` = sistem tidak akan menampilkan dialog izin lagi; hanya bisa lewat Pengaturan HP. */
  | { status: 'denied'; canAskAgain: boolean }
  /** Layanan lokasi HP dimatikan. */
  | { status: 'off' }
  /** Izin ada, tetapi posisi tidak didapat (tanpa sinyal, melewati batas waktu). */
  | { status: 'failed' };

/** Posisi dari sistem; `accuracy` = radius ketidakpastian dalam meter. */
export type Fix = GeoPosition & { accuracy?: number | null };

export interface LocationApi {
  /** `precise: false` = pengguna hanya mengizinkan lokasi perkiraan. */
  requestPermission(): Promise<{ granted: boolean; canAskAgain: boolean; precise: boolean }>;
  servicesEnabled(): Promise<boolean>;
  /** Posisi terakhir yang masih baru, atau `null`. `maxErrorM` menolak yang lebih kasar dari itu. */
  lastKnown(maxErrorM?: number): Promise<Fix | null>;
  current(): Promise<Fix>;
}

export const LOCATE_TIMEOUT_MS = 10_000;
/** Lebih kasar dari ini, jarak di daftar bisa meleset jauh dan pengguna perlu diberi tahu. */
export const APPROXIMATE_ABOVE_M = 1000;
/** Posisi terakhir langsung dipakai bila setidaknya seakurat ini; kalau tidak, posisi baru dicari dulu. */
export const GOOD_ENOUGH_M = 500;

export interface LocateOptions {
  /** Cari posisi baru dulu, jangan langsung memakai posisi terakhir ("Perbarui lokasi"). */
  fresh?: boolean;
  timeoutMs?: number;
}

export async function locateUser(api: LocationApi, { fresh = false, timeoutMs = LOCATE_TIMEOUT_MS }: LocateOptions = {}): Promise<LocateResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const permission = await api.requestPermission();
    if (!permission.granted) return { status: 'denied', canAskAgain: permission.canAskAgain };
    if (!(await api.servicesEnabled())) return { status: 'off' };
    // Batas waktu hanya untuk pencarian posisi: pengguna boleh lama membaca dialog izin.
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), timeoutMs);
    });
    // Dengan izin perkiraan, posisi yang lebih akurat tidak akan pernah datang, jadi yang kasar langsung diterima.
    const recent = () => api.lastKnown(permission.precise ? GOOD_ENOUGH_M : undefined);
    const find = async () => (fresh ? null : await recent()) ?? (await api.current());
    // Tidak dapat posisi baru: posisi kasar yang masih baru tetap lebih berguna daripada pesan gagal.
    const found = (await Promise.race([find().catch(() => null), timeout])) ?? (await api.lastKnown());
    if (!found) return { status: 'failed' };
    return {
      status: 'ok',
      position: { latitude: found.latitude, longitude: found.longitude },
      approximate: (found.accuracy ?? 0) > APPROXIMATE_ABOVE_M,
    };
  } catch {
    return { status: 'failed' };
  } finally {
    clearTimeout(timer);
  }
}
