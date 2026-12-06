/** Jam aplikasi. Mode mock bisa mengatur "hari ini" (menu dev) untuk menguji state tanggal-tagih; produksi selalu waktu sebenarnya. */
let override: Date | null = null;

export function getNow(): Date {
  return override ? new Date(override.getTime()) : new Date();
}

export function setNowOverride(date: Date | null): void {
  override = date;
}

export function hasNowOverride(): boolean {
  return override !== null;
}
