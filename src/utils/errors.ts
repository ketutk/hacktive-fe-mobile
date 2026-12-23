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
  // I-13: kode lain yang bisa diterima nasabah (src/**/*.service.ts BE, dicek 9 Des 2026).
  TOKEN_EXPIRED: 'Sesi berakhir. Silakan masuk lagi.',
  TOKEN_REVOKED: 'Sesi berakhir. Silakan masuk lagi.',
  NETWORK_ERROR: 'Tidak bisa terhubung ke server. Periksa koneksimu.',
  NETWORK_TIMEOUT: 'Server terlalu lama merespons. Coba lagi.',
  ACCOUNT_NOT_FOUND: 'Rekening tidak ditemukan.',
  ACCOUNT_NOT_ACTIVE: 'Rekening tidak aktif. Pilih rekening lain.',
  ACCOUNT_NOT_ELIGIBLE: 'Rekening ini tidak dapat dipakai untuk autodebet.',
  INSUFFICIENT_BALANCE: 'Saldo rekening tidak cukup.',
  BILLER_NOT_FOUND: 'Biller tidak ditemukan.',
  BILLER_INACTIVE: 'Biller ini sedang tidak tersedia.',
  BILLER_NOT_ACTIVE: 'Biller ini sedang tidak tersedia.',
  PARTNER_UNAVAILABLE: 'Biller sedang gangguan. Coba lagi nanti.',
  PARTNER_INQUIRY_REJECTED: 'Tagihan tidak ditemukan atau ditolak biller. Periksa ID pelanggan.',
  PARTNER_CHARGE_REJECTED: 'Pembayaran ditolak biller.',
  INVALID_BIOMETRIC_CHALLENGE: 'Waktu verifikasi habis. Ulangi verifikasi biometrik.',
  BIOMETRIC_DEVICE_NOT_FOUND: 'Perangkat ini belum terdaftar untuk verifikasi. Aktifkan lagi sidik jari/Face ID.',
  INVALID_PUBLIC_KEY: 'Kunci perangkat tidak valid. Daftarkan ulang biometrik.',
  MANDATE_NOT_FOUND: 'Autodebet tidak ditemukan.',
  MANDATE_NOT_ACTIVE: 'Autodebet ini sedang tidak aktif.',
  MANDATE_NOT_VERIFIED: 'Autodebet belum diverifikasi biometrik.',
  MANUAL_REMINDER_ALREADY_EXISTS: 'Pengingat manual untuk tagihan ini sudah ada.',
  /** BE memakai kode generik ini untuk transaksi/struk dan notifikasi yang tidak ada atau bukan milik nasabah. */
  NOT_FOUND: 'Data tidak ditemukan atau sudah tidak tersedia.',
  TRANSACTION_NOT_FOUND: 'Transaksi tidak ditemukan.',
  NOTIFICATION_NOT_FOUND: 'Notifikasi tidak ditemukan.',
  INVALID_DATE_RANGE: 'Rentang tanggal tidak valid.',
  RESOURCE_BUSY: 'Permintaan sedang diproses. Coba lagi sebentar.',
  TRANSACTION_IN_PROGRESS: 'Transaksi sedang diproses. Coba lagi sebentar.',
  ROUTE_NOT_FOUND: 'Fitur ini belum tersedia di server.',
  SERVICE_UNAVAILABLE: 'Layanan sedang tidak tersedia. Coba lagi nanti.',
  INTERNAL_SERVER_ERROR: 'Terjadi gangguan di server. Coba lagi nanti.',
};

export function errorCode(e: unknown): string | undefined {
  return e instanceof ApiError ? e.code : undefined;
}

export function errorMessage(e: unknown, fallback = 'Terjadi kesalahan. Coba lagi.'): string {
  if (e instanceof ApiError) {
    if (MESSAGES[e.code]) return MESSAGES[e.code];
    if (e.status === 0) return MESSAGES.NETWORK_ERROR;
    // Kode tak dikenal: pesan BE berbahasa Inggris, jadi jangan ditampilkan ke nasabah (ID permintaan tetap ada di banner).
    if (e.status >= 500) return MESSAGES.INTERNAL_SERVER_ERROR;
    return fallback;
  }
  return fallback;
}

/** `VALIDATION_ERROR` dari BE untuk field tertentu (details[].field), untuk ditampilkan inline di bawah input (I-13). */
export function isFieldError(e: unknown, field: string): boolean {
  return e instanceof ApiError && e.code === 'VALIDATION_ERROR' && !!e.details?.some((d) => d.field === field);
}

/** ID permintaan BE untuk ditampilkan kecil di banner error (bantu tim support). */
export function errorRequestId(e: unknown): string | undefined {
  return e instanceof ApiError ? e.requestId : undefined;
}

/** Gangguan koneksi (tidak ada respons dari server). */
export function isNetworkError(e: unknown): boolean {
  return e instanceof ApiError && e.status === 0;
}

/**
 * Kegagalan sementara yang bukan penolakan sesi: tidak ada respons, server gangguan (5xx), batas waktu (408), atau
 * terlalu banyak permintaan (429). Sesi nasabah harus tetap disimpan; 4xx lain berarti server menolak permintaannya.
 */
export function isTemporaryError(e: unknown): boolean {
  return e instanceof ApiError && (e.status === 0 || e.status === 408 || e.status === 429 || e.status >= 500);
}

/** Kode yang ditangani sheet "Sesi berakhir"; tidak perlu toast/banner tambahan. */
export function isSessionError(e: unknown): boolean {
  const c = errorCode(e);
  return c === 'UNAUTHORIZED' || c === 'INVALID_TOKEN' || c === 'TOKEN_NOT_FOUND' || c === 'TOKEN_EXPIRED' || c === 'TOKEN_REVOKED' || c === 'ACCOUNT_SUSPENDED';
}

/** Pesan + ID permintaan untuk banner error, contoh: "Biller belum merespons. (ID: abc123)". */
export function errorDetail(e: unknown, fallback?: string): string {
  const rid = errorRequestId(e);
  return `${errorMessage(e, fallback)}${rid ? ` (ID: ${rid})` : ''}`;
}
