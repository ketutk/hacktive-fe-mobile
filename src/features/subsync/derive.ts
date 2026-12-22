/**
 * Turunan tampilan untuk Ringkasan (M-03) & Kalender (M-04). Murni (tanpa React) supaya mudah dites.
 * Field yang belum dari BE (`paymentStatus`, `priceHike`) boleh undefined → fallback aman.
 */
import { categoryLabels, type CategoryKey, type StatusTone } from '../../theme';
import type { CalendarView } from '../../data/types';
import Decimal from 'decimal.js';
import { DAYS_ID, MONTHS_ID_SHORT, diffDays, parseMonthKey, toDateKey, toWib } from '../../utils/date';
import { formatAccountType } from '../../utils/format';

export type CalendarItem = CalendarView['items'][number];

export const CATEGORY_FILTERS: Array<{ value: 'ALL' | CategoryKey; label: string }> = [
  { value: 'ALL', label: 'Semua' },
  { value: 'STREAMING', label: categoryLabels.STREAMING },
  { value: 'SAAS', label: categoryLabels.SAAS },
  { value: 'UTILITIES', label: categoryLabels.UTILITIES },
  { value: 'TELCO', label: categoryLabels.TELCO },
];

export function todayKey(now: Date): string {
  return toDateKey(toWib(now));
}

/** Label lengkap: "Sabtu, 12 Des 2026". */
export function longDateLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DAYS_ID[weekday]}, ${d} ${MONTHS_ID_SHORT[m - 1]} ${y}`;
}

/** Label ringkas: "Min, 20 Des". */
export function shortDateLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DAYS_ID[weekday].slice(0, 3)}, ${d} ${MONTHS_ID_SHORT[m - 1]}`;
}

/** Chip waktu debet: "Hari ini", "Besok", "H-3". */
export function countdownLabel(dueDate: string, today: string): string {
  const n = diffDays(today, dueDate);
  if (n <= 0) return 'Hari ini';
  if (n === 1) return 'Besok';
  return `H-${n}`;
}

export interface ChipSpec {
  label: string;
  tone: StatusTone;
}

/** Chip status pada baris langganan (Design System §4.7), urut prioritas. */
export function mandateChip(item: Pick<CalendarItem, 'status' | 'priceHike'> & { paymentStatus?: CalendarItem['paymentStatus'] }): ChipSpec {
  if (item.status === 'PAUSED') return { label: 'Dijeda', tone: 'neutral' };
  if (item.status === 'TERMINATED') return { label: 'Dihentikan', tone: 'danger' };
  if (item.paymentStatus === 'FAILED') return { label: 'Gagal bayar', tone: 'danger' };
  if (item.paymentStatus === 'RETRY_QUEUE') return { label: 'Dicoba ulang', tone: 'warning' };
  if (item.priceHike?.detected) return { label: 'Tarif naik', tone: 'warning' };
  if (item.paymentStatus === 'PAID') return { label: 'Lunas', tone: 'success' };
  return { label: 'Aktif', tone: 'success' };
}

/** Debet bulan ini gagal atau masih dicoba ulang (BE-08 `paymentStatus`). */
export function paymentFailed(item: Pick<CalendarItem, 'paymentStatus'>): boolean {
  return item.paymentStatus === 'FAILED' || item.paymentStatus === 'RETRY_QUEUE';
}

/**
 * Item "Perlu dicek" (hanya langganan aktif): tarif naik atau debet bulan ini gagal/dicoba ulang.
 * Satu aturan untuk Ringkasan dan kartu SubSync di Beranda supaya hitungannya sama.
 */
export function needsAttention(item: CalendarItem): boolean {
  return item.status === 'ACTIVE' && (!!item.priceHike?.detected || paymentFailed(item));
}

/**
 * Jumlah kartu di carousel "Perlu dicek": saldo kurang + kenaikan tarif + debet gagal.
 * Satu langganan bisa punya lebih dari satu kartu. Chip "N dicek" di Beranda memakai angka ini.
 */
export function attentionCount(items: readonly CalendarItem[], low: readonly LowFundsAlert[]): number {
  return items.filter(needsAttention).reduce((n, i) => n + (i.priceHike?.detected ? 1 : 0) + (paymentFailed(i) ? 1 : 0), low.length);
}

/** Debet dalam `days` hari ke depan (inklusif hari ini), belum lunas, langganan aktif. */
export function dueWithin(items: CalendarItem[], today: string, days: number): CalendarItem[] {
  return items
    .filter((i) => {
      if (i.status !== 'ACTIVE' || i.paymentStatus === 'PAID') return false;
      const n = diffDays(today, i.effectiveDueDate);
      return n >= 0 && n <= days;
    })
    .sort((a, b) => a.effectiveDueDate.localeCompare(b.effectiveDueDate));
}

export interface LowFundsAlert {
  mandateId: number;
  name: string;
  dueDate: string;
  /** Tagihan + biaya admin */
  total: string;
  /** Bagian tagihan ini yang tidak tertutup saldo (> 0) */
  shortfall: string;
}

/**
 * PRD §5.3 "Saldo kurang (pengingat)" / BR-07: debet dalam jendela `soon` (hasil `dueWithin`) yang tidak
 * tertutup saldo rekening sumbernya. Saldo dipakai berurutan per rekening sesuai tanggal debet, jadi
 * kekurangan tagihan kedua sudah memperhitungkan tagihan pertama. Mandat tanpa rekening/saldo yang
 * diketahui dilewati; item gagal/antrean ulang ditangani alur M-16.
 */
export function lowFundsAlerts(
  soon: CalendarItem[],
  accountIdOf: (mandateId: number) => number | undefined,
  balanceOf: (accountId: number) => string | undefined
): LowFundsAlert[] {
  const used = new Map<number, Decimal>();
  const out: LowFundsAlert[] = [];
  for (const i of soon) {
    if (i.paymentStatus === 'FAILED' || i.paymentStatus === 'RETRY_QUEUE') continue;
    const acc = accountIdOf(i.mandateId);
    const bal = acc === undefined ? undefined : balanceOf(acc);
    if (acc === undefined || bal === undefined) continue;
    const total = new Decimal(i.estimatedTotal);
    const need = (used.get(acc) ?? new Decimal(0)).plus(total);
    used.set(acc, need);
    const short = Decimal.min(total, Decimal.max(0, need.minus(bal)));
    if (short.gt(0)) out.push({ mandateId: i.mandateId, name: i.displayName, dueDate: i.effectiveDueDate, total: total.toFixed(2), shortfall: short.toFixed(2) });
  }
  return out;
}

/** Dua bulan berturut-turut dibutuhkan bila jendela 7 hari melewati akhir bulan. */
export function windowSpansNextMonth(today: string, days: number): boolean {
  const [y, m, d] = today.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return d + days > lastDay;
}

/** Grid bulan: sel kosong (null) di depan agar Senin menjadi kolom pertama. */
export function monthGrid(key: string): Array<number | null> {
  const { year, month } = parseMonthKey(key);
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay(); // 0 = Minggu
  const lead = (firstWeekday + 6) % 7;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: Array<number | null> = Array(lead).fill(null);
  for (let d = 1; d <= days; d += 1) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

/** Kelompok mingguan (Senin–Minggu) untuk tampilan Daftar. */
export function groupByWeek(items: CalendarItem[]): Array<{ key: string; label: string; items: CalendarItem[] }> {
  const groups = new Map<string, CalendarItem[]>();
  for (const it of items) {
    const [y, m, d] = it.effectiveDueDate.split('-').map(Number);
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const mondayOffset = (weekday + 6) % 7;
    const monday = new Date(Date.UTC(y, m - 1, d - mondayOffset));
    const key = monday.toISOString().slice(0, 10);
    groups.set(key, [...(groups.get(key) ?? []), it]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, list]) => {
      const start = new Date(`${key}T00:00:00Z`);
      const end = new Date(start.getTime() + 6 * 86_400_000);
      const f = (dt: Date) => `${dt.getUTCDate()} ${MONTHS_ID_SHORT[dt.getUTCMonth()]}`;
      return { key, label: `${f(start)} – ${f(end)}`, items: list.sort((a, b) => a.effectiveDueDate.localeCompare(b.effectiveDueDate)) };
    });
}

/** "••4321" dari nomor rekening. */
export function maskAccount(accountNumber: string): string {
  return `••${accountNumber.slice(-4)}`;
}

/**
 * Label rekening ringkas: jenis rekening tanpa awalan "BNI " + nomor tersamar, mis. "Taplus Muda ••4321".
 * Tanpa `accountNumber` (null/undefined) hanya jenisnya. Dipakai detail, aktivasi, sukses, struk, ringkasan.
 */
export function shortAccountLabel(accountType: string, accountNumber?: string | null): string {
  const type = formatAccountType(accountType).replace(/^BNI /, '');
  return accountNumber == null ? type : `${type} ${maskAccount(accountNumber)}`;
}

/** Toast untuk aksi "Top up" (dashboard & detail mandat): top up belum terhubung di versi demo. */
export const TOP_UP_DEMO_MESSAGE = 'Top up tersedia di menu utama wondr. Fitur ini belum terhubung di versi demo.';
