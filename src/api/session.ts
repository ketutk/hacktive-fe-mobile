/**
 * Penghubung "sesi berakhir" antara lapisan data (API client / mock) dan UI.
 * `src/stores/auth.store.ts` mendaftarkan handler saat modul dimuat; client/mock memanggil `notifySessionExpired()` (MX-1).
 */
let handler: (() => void) | null = null;

export function setOnSessionExpiredHandler(fn: (() => void) | null): void {
  handler = fn;
}

export function notifySessionExpired(): void {
  handler?.();
}
