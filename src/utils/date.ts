/**
 * Util tanggal WIB (Asia/Jakarta, UTC+7, tanpa DST). Timestamp dari BE selalu ISO UTC;
 * tanggal kalender (`YYYY-MM-DD`, `YYYY-MM`) diperlakukan apa adanya tanpa konversi zona.
 * Semua fungsi menerima `now` eksplisit agar mode mock bisa mengatur "hari ini".
 */
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const MONTHS_ID_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const DAYS_ID_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export interface WibParts {
  year: number;
  /** 1–12 */
  month: number;
  day: number;
  hour: number;
  minute: number;
  /** 0 = Minggu … 6 = Sabtu */
  weekday: number;
}

export function toWib(input: string | Date): WibParts {
  const d = new Date((typeof input === 'string' ? new Date(input) : input).getTime() + WIB_OFFSET_MS);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    weekday: d.getUTCDay(),
  };
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Tanggal tagih 29/30/31 dipotong ke hari terakhir bulan pendek (sama seperti BE). */
export function clampBillingDay(year: number, month: number, day: number): number {
  return Math.min(day, daysInMonth(year, month));
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** "2026-12" */
export function monthKey(year: number, month: number): string {
  return `${year}-${pad2(month)}`;
}

export function parseMonthKey(key: string): { year: number; month: number } {
  const [y, m] = key.split('-').map(Number);
  return { year: y, month: m };
}

export function shiftMonth(key: string, delta: number): string {
  const { year, month } = parseMonthKey(key);
  const idx = year * 12 + (month - 1) + delta;
  return monthKey(Math.floor(idx / 12), (idx % 12) + 1);
}

/** "2026-12-25" untuk hari tagih pada bulan tertentu (sudah di-clamp). */
export function dueDateOf(key: string, billingDay: number): string {
  const { year, month } = parseMonthKey(key);
  return `${key}-${pad2(clampBillingDay(year, month, billingDay))}`;
}

/** Selisih hari kalender antara dua tanggal `YYYY-MM-DD` (b - a). */
export function diffDays(a: string, b: string): number {
  const ms = (s: string) => {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((ms(b) - ms(a)) / 86_400_000);
}

export function toDateKey(p: Pick<WibParts, 'year' | 'month' | 'day'>): string {
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

/** Tanggal debet berikutnya (>= hari ini) untuk mandat dengan hari tagih tertentu. */
export function nextDueDate(billingDay: number, now: Date): string {
  const t = toWib(now);
  const thisMonth = dueDateOf(monthKey(t.year, t.month), billingDay);
  if (diffDays(toDateKey(t), thisMonth) >= 0) return thisMonth;
  return dueDateOf(shiftMonth(monthKey(t.year, t.month), 1), billingDay);
}

/** "5 Des 2026" dari ISO UTC (dikonversi ke WIB) atau `YYYY-MM-DD` (apa adanya). */
export function formatDate(input: string | Date, opts?: { long?: boolean; withYear?: boolean }): string {
  const withYear = opts?.withYear ?? true;
  let year: number, month: number, day: number;
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    [year, month, day] = input.split('-').map(Number);
  } else {
    ({ year, month, day } = toWib(input));
  }
  const m = (opts?.long ? MONTHS_ID : MONTHS_ID_SHORT)[month - 1];
  return withYear ? `${day} ${m} ${year}` : `${day} ${m}`;
}

/** "14.02 WIB" */
export function formatTime(input: string | Date): string {
  const t = toWib(input);
  return `${pad2(t.hour)}.${pad2(t.minute)} WIB`;
}

/** "2 Des 2026 · 14.02 WIB" */
export function formatDateTime(input: string | Date): string {
  return `${formatDate(input)} · ${formatTime(input)}`;
}

/** "Desember 2026" */
export function formatMonth(key: string): string {
  const { year, month } = parseMonthKey(key);
  return `${MONTHS_ID[month - 1]} ${year}`;
}

/** Waktu relatif untuk inbox: "baru saja", "5 menit lalu", "2 jam lalu", "Kemarin", "3 hari lalu", lalu tanggal. */
export function relativeTime(iso: string, now: Date): string {
  const diffMin = Math.round((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (diffMin < 1) return 'Baru saja';
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const hours = Math.floor(diffMin / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = diffDays(toDateKey(toWib(iso)), toDateKey(toWib(now)));
  if (days === 1) return 'Kemarin';
  if (days < 7) return `${days} hari lalu`;
  return formatDate(iso, { withYear: toWib(iso).year !== toWib(now).year });
}
