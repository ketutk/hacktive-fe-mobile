/**
 * Penghubung "sesi berakhir" antara lapisan data (API client / mock) dan UI.
 * AuthContext mendaftarkan handler; client/mock memanggil `notifySessionExpired()` (MX-1).
 */
let handler: (() => void) | null = null;

export function setOnSessionExpiredHandler(fn: (() => void) | null): void {
  handler = fn;
}

export function notifySessionExpired(): void {
  handler?.();
}
