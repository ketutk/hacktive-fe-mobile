import { ApiError } from '../api/errors';

/** Pesan ramah pengguna per `error.code` BE (MX-2). Kode yang tidak dikenal memakai pesan dari BE. */
const MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'Email atau password salah.',
  ACCOUNT_SUSPENDED: 'Akunmu sedang ditangguhkan. Hubungi BNI Call 1500046.',
  UNAUTHORIZED: 'Sesi berakhir. Silakan masuk lagi.',
  INVALID_TOKEN: 'Sesi berakhir. Silakan masuk lagi.',
  TOKEN_NOT_FOUND: 'Sesi berakhir. Silakan masuk lagi.',
  PARTNER_TIMEOUT: 'Biller belum merespons. Coba lagi sebentar lagi.',
  BILLER_IN_MAINTENANCE: 'Biller sedang dalam perbaikan. Coba lagi nanti.',
  INVALID_CUSTOMER_REF: 'Format ID pelanggan tidak sesuai.',
  CUSTOMER_NOT_FOUND: 'ID pelanggan tidak terdaftar di biller.',
  MANDATE_ALREADY_EXISTS: 'Kamu sudah punya autodebet aktif untuk ID ini.',
  INVALID_BIOMETRIC_SIGNATURE: 'Verifikasi biometrik gagal. Coba lagi.',
  MANDATE_TERMINATED: 'Autodebet ini sudah dibatalkan.',
  MANDATE_TERMINATED_IRREVERSIBLE: 'Autodebet ini sudah dibatalkan.',
  PRICE_HIKE_NOT_ACTIVE: 'Kenaikan tarif ini sudah disetujui.',
  INVALID_STATUS_TRANSITION: 'Status autodebet tidak bisa diubah ke pilihan ini.',
  NOT_IMPLEMENTED: 'Fitur ini belum tersedia di server.',
  VALIDATION_ERROR: 'Data belum sesuai. Periksa kembali isianmu.',
};

export function errorCode(e: unknown): string | undefined {
  return e instanceof ApiError ? e.code : undefined;
}

export function errorMessage(e: unknown, fallback = 'Terjadi kesalahan. Coba lagi.'): string {
  if (e instanceof ApiError) {
    if (e.status === 0 && !MESSAGES[e.code]) return 'Tidak bisa terhubung ke server. Periksa koneksimu.';
    return MESSAGES[e.code] ?? e.message ?? fallback;
  }
  return fallback;
}

/** ID permintaan BE untuk ditampilkan kecil di banner error (bantu tim support). */
export function errorRequestId(e: unknown): string | undefined {
  return e instanceof ApiError ? e.requestId : undefined;
}

/** Gangguan koneksi (tidak ada respons dari server). */
export function isNetworkError(e: unknown): boolean {
  return e instanceof ApiError && e.status === 0;
}

/** Kode yang ditangani sheet "Sesi berakhir"; tidak perlu toast/banner tambahan. */
export function isSessionError(e: unknown): boolean {
  const c = errorCode(e);
  return c === 'UNAUTHORIZED' || c === 'INVALID_TOKEN' || c === 'TOKEN_NOT_FOUND' || c === 'TOKEN_EXPIRED' || c === 'ACCOUNT_SUSPENDED';
}

/** Pesan + ID permintaan untuk banner error, contoh: "Biller belum merespons. (ID: abc123)". */
export function errorDetail(e: unknown, fallback?: string): string {
  const rid = errorRequestId(e);
  return `${errorMessage(e, fallback)}${rid ? ` (ID: ${rid})` : ''}`;
}
