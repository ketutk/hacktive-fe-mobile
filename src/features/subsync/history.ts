/**
 * Turunan tampilan untuk Riwayat/Struk (M-12), Inbox (M-11), dan detail kegagalan (M-16). Murni, tanpa React.
 */
import type { NotificationDTO } from '../../api/notifications.api';
import type { FailureCode, TransactionDTO } from '../../api/transactions.api';
import type { MandateDTO } from '../../api/subscriptions.api';
import type { StatusTone } from '../../theme';
import { MONTHS_ID, MONTHS_ID_SHORT, diffDays, pad2, toDateKey, toWib } from '../../utils/date';
import type { ChipSpec } from './derive';
import { formatRp } from '../../utils/money';

type FailureSource = Pick<TransactionDTO, 'failureReason'> & { failureCode?: FailureCode | null };

/** Chip status transaksi (M12-1, PRD §5.3): "Berhasil (dicoba ulang)", "Gagal — Saldo tidak cukup". */
export function txChip(t: Pick<TransactionDTO, 'status' | 'retryCount'> & Partial<FailureSource>): ChipSpec {
  switch (t.status) {
    case 'SUCCESS':
      return { label: t.retryCount > 0 ? 'Berhasil (dicoba ulang)' : 'Berhasil', tone: 'success' };
    case 'FAILED':
      return { label: isInsufficient({ failureReason: t.failureReason ?? null, failureCode: t.failureCode }) ? 'Gagal — Saldo tidak cukup' : 'Gagal', tone: 'danger' };
    case 'RETRY_QUEUE':
      return { label: 'Dicoba ulang', tone: 'warning' };
    default:
      return { label: 'Diproses', tone: 'neutral' };
  }
}

/** Saldo kurang: pakai `failureCode` (be-spec/BE-10.md) bila ada, selain itu tebak dari teks bebas BE lama. */
export const isInsufficient = (t: FailureSource) =>
  t.failureCode ? t.failureCode === 'INSUFFICIENT_BALANCE' : /insufficient/i.test(t.failureReason ?? '');

/** Label kode alasan gagal (be-spec/BE-10.md). */
export const FAILURE_LABELS: Record<FailureCode, string> = {
  INSUFFICIENT_BALANCE: 'Saldo tidak cukup',
  ACCOUNT_NOT_ELIGIBLE: 'Rekening tidak dapat didebet',
  PARTNER_TIMEOUT: 'Biller tidak merespons',
  PARTNER_UNAVAILABLE: 'Biller sedang gangguan',
  PARTNER_REJECTED: 'Ditolak biller',
  BILLER_IN_MAINTENANCE: 'Biller sedang perbaikan',
  MAX_RETRY_EXCEEDED: 'Gagal setelah 3× percobaan',
  UNKNOWN: 'Tidak diketahui',
};

/**
 * Alasan gagal untuk pengguna. `failureCode` (BE-10) diutamakan; tanpa itu, teks bebas BE lama
 * (Inggris) diterjemahkan dengan pola.
 */
export function failureLabel(t: FailureSource): string {
  if (t.failureCode) return FAILURE_LABELS[t.failureCode] ?? FAILURE_LABELS.UNKNOWN;
  const reason = t.failureReason;
  if (!reason) return 'Tidak diketahui';
  // BE: "Max retry attempts exceeded (3): Partner … Timeout" → cek sebelum pola timeout.
  if (/retr(y|ies)/i.test(reason)) return FAILURE_LABELS.MAX_RETRY_EXCEEDED;
  if (/insufficient/i.test(reason)) return 'Saldo tidak cukup';
  if (/timeout|timed out/i.test(reason)) return 'Biller tidak merespons';
  if (/maintenance/i.test(reason)) return 'Biller sedang perbaikan';
  if (/block|suspend/i.test(reason)) return 'Rekening tidak dapat didebet';
  if (/unavailable/i.test(reason)) return FAILURE_LABELS.PARTNER_UNAVAILABLE;
  if (/reject/i.test(reason)) return FAILURE_LABELS.PARTNER_REJECTED;
  // T-5: teks bebas BE (Inggris) yang tidak dikenali tidak ditampilkan mentah ke nasabah.
  return FAILURE_LABELS.UNKNOWN;
}

/** Judul status di struk. */
export function receiptHeadline(t: Pick<TransactionDTO, 'status'> & FailureSource): { text: string; tone: StatusTone } {
  if (t.status === 'SUCCESS') return { text: 'Pembayaran Berhasil', tone: 'success' };
  if (t.status === 'FAILED') return { text: isInsufficient(t) ? 'Pembayaran Gagal,\nSaldo Anda Tidak Cukup' : 'Pembayaran Gagal', tone: 'danger' };
  if (t.status === 'RETRY_QUEUE') return { text: 'Pembayaran Tertunda,\nAkan Dicoba Ulang', tone: 'warning' };
  return { text: 'Pembayaran Diproses', tone: 'neutral' };
}

/** Nomor referensi struk: `referenceNumber` dari BE (be-spec/BE-10.md), atau format yang sama dibuat lokal. */
export function receiptNumber(t: Pick<TransactionDTO, 'billerCode' | 'executedAt' | 'transactionId' | 'referenceNumber'>): string {
  if (t.referenceNumber) return t.referenceNumber;
  const p = toWib(t.executedAt);
  return `${(t.billerCode ?? 'SUBSYNC').replace(/_/g, '-')}-${p.year}${pad2(p.month)}${pad2(p.day)}-${String(t.transactionId).padStart(4, '0')}`;
}

/** Nomor mandat: `mandateNumber` dari BE (be-spec/BE-10.md), atau `MDT-{YYYYMMDD createdAt WIB}-{id 4 digit}` lokal. */
export function mandateNumberOf(m: Pick<MandateDTO, 'mandateId' | 'createdAt' | 'mandateNumber'>): string {
  if (m.mandateNumber) return m.mandateNumber;
  const p = toWib(m.createdAt);
  return `MDT-${p.year}${pad2(p.month)}${pad2(p.day)}-${String(m.mandateId).padStart(4, '0')}`;
}

/** Kelompok per bulan, urut terbaru dulu: [{ key: '2026-12', label: 'Desember 2026', items }]. */
export function groupTxByMonth(items: TransactionDTO[]): Array<{ key: string; label: string; items: TransactionDTO[] }> {
  const map = new Map<string, TransactionDTO[]>();
  for (const t of items) {
    const p = toWib(t.executedAt);
    const key = `${p.year}-${pad2(p.month)}`;
    map.set(key, [...(map.get(key) ?? []), t]);
  }
  return [...map.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([key, list]) => {
      const [y, m] = key.split('-').map(Number);
      return { key, label: `${MONTHS_ID[m - 1]} ${y}`, items: list };
    });
}

/** "05.06 WIB" → untuk baris waktu transaksi: "1 Des 2026, 05.06 WIB". */
export function txDateTime(iso: string): string {
  const p = toWib(iso);
  return `${p.day} ${MONTHS_ID_SHORT[p.month - 1]} ${p.year}, ${pad2(p.hour)}.${pad2(p.minute)} WIB`;
}

// ---------- Inbox (M-11) ----------
export type NotifFilter = 'ALL' | 'REMINDER' | 'ALERT' | 'RECEIPT';

export const NOTIF_FILTERS: Array<{ value: NotifFilter; label: string }> = [
  { value: 'ALL', label: 'Semua' },
  { value: 'REMINDER', label: 'Pengingat' },
  { value: 'ALERT', label: 'Peringatan' },
  { value: 'RECEIPT', label: 'Struk' },
];

const ALERT_EVENTS = new Set(['PRICE_HIKE_ALERT', 'DEBIT_FAILED']);

/** Pengingat = *_REMINDER; Peringatan = tarif naik, debet gagal; Struk = kategori transaksi. */
export function matchesNotifFilter(n: Pick<NotificationDTO, 'eventType' | 'category'>, f: NotifFilter): boolean {
  if (f === 'ALL') return true;
  if (f === 'REMINDER') return n.eventType.includes('REMINDER');
  if (f === 'ALERT') return ALERT_EVENTS.has(n.eventType);
  return n.category === 'TRANSACTION';
}

export type NotifKind = 'reminder' | 'priceHike' | 'success' | 'failed' | 'other';

export function notifKind(eventType: string): NotifKind {
  if (eventType.includes('REMINDER')) return 'reminder';
  if (eventType === 'PRICE_HIKE_ALERT') return 'priceHike';
  if (eventType === 'DEBIT_SUCCESS') return 'success';
  if (eventType === 'DEBIT_FAILED') return 'failed';
  return 'other';
}

/** Waktu inbox: "05.00" (hari ini), "Kemarin 05.06", "30 Nov". */
export function notifTime(iso: string, now: Date): string {
  const p = toWib(iso);
  const days = diffDays(toDateKey(p), toDateKey(toWib(now)));
  if (days <= 0) return `${pad2(p.hour)}.${pad2(p.minute)}`;
  if (days === 1) return `Kemarin ${pad2(p.hour)}.${pad2(p.minute)}`;
  return `${p.day} ${MONTHS_ID_SHORT[p.month - 1]}`;
}

// ---------- Teks inbox (M-11 / M-13) ----------
export interface NotifText {
  title: string;
  body: string;
  /** Pengingat yang menandai saldo belum cukup (`metadata.flags.balanceSufficient === false`). */
  lowFunds: boolean;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : null);

/** "56490.00" (BE) / "186.000" (teks seed) → angka desimal untuk `formatRp`. */
function parseRp(raw: string): string {
  return /^\d+\.\d{2}$/.test(raw) ? raw : raw.replace(/\./g, '').replace(',', '.');
}

/** Nama biller dari judul BE lama "Upcoming Auto-Debit: Spotify Premium". */
const nameFromTitle = (title: string) => (title.includes(': ') ? title.slice(title.indexOf(': ') + 2) : title);

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null);

/** `metadata.dueDate` "2026-12-28" → "28 Des". */
function dueLabel(v: unknown): string | null {
  const m = typeof v === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(v) : null;
  return m ? `${Number(m[3])} ${MONTHS_ID_SHORT[Number(m[2]) - 1]}` : null;
}

/**
 * Judul & isi notifikasi untuk nasabah. Sejak BE 17 Des, teks push sudah berbahasa Indonesia tanpa
 * nominal dan `metadata` memuat `billerName` (+ `dueDate` untuk pengingat). Inbox menyusun ulang dari
 * `metadata` agar nominal & tanggal tampil; notifikasi lama berteks Inggris ("Rp 56490.00") disusun
 * dari pola teksnya. Notifikasi lain ditampilkan apa adanya.
 */
export function notifText(
  n: Pick<NotificationDTO, 'eventType' | 'title' | 'body' | 'metadata'>,
  mandate?: Pick<MandateDTO, 'billerName' | 'billingCycleDay'>
): NotifText {
  const billerName = mandate?.billerName;
  const meta = (n.metadata ?? {}) as Record<string, unknown>;
  const flags = (meta.flags ?? {}) as Record<string, unknown>;
  const raw = { title: n.title, body: n.body, lowFunds: false };

  if (n.eventType === 'MANDATE_REMINDER' || n.eventType === 'PRICE_HIKE_ALERT') {
    const m = /^Rp ([\d.,]+) will be debited in (\d+) days? for (.+)\.$/.exec(n.body);
    const total = typeof meta.totalEstimated === 'string' ? meta.totalEstimated : m ? parseRp(m[1]) : null;
    const days = num(meta.daysBefore) ?? (m ? Number(m[2]) : null);
    if (total === null || days === null) return raw;
    const name = str(meta.billerName) ?? billerName ?? (m ? m[3] : nameFromTitle(n.title));
    // Tanggal tagih, bukan `createdAt + daysBefore`: notifikasi seed dan job yang dipicu Ops untuk tanggal lain dibuat di luar H-X.
    const due = dueLabel(meta.dueDate);
    const when = due ? `pada ${due}` : mandate ? `tanggal ${mandate.billingCycleDay}` : days === 0 ? 'hari ini' : `dalam ${days} hari`;
    const lowFunds = flags.balanceSufficient === false;
    const hike = n.eventType === 'PRICE_HIKE_ALERT' || flags.priceHikeDetected === true;
    return {
      title: lowFunds ? `Saldo kurang untuk ${name}` : hike ? `Tarif ${name} naik` : `Pengingat debet: ${name}`,
      body: `${name} (${formatRp(total)}) akan didebet ${when}. ${
        lowFunds ? 'Saldo rekeningmu belum cukup. Isi saldo sebelum tanggal debet agar autodebet tidak gagal.' : flags.balanceSufficient === true ? 'Saldo kamu mencukupi.' : ''
      }`.trim(),
      lowFunds,
    };
  }

  if (n.eventType === 'DEBIT_SUCCESS' || n.eventType === 'DEBIT_FAILED') {
    const ok = n.eventType === 'DEBIT_SUCCESS';
    const metaName = str(meta.billerName);
    // Notifikasi seed berteks Indonesia tanpa `billerName` sudah final: tampilkan apa adanya.
    if (!metaName && !/^Auto-Debit (Successful|Failed):/.test(n.title)) return raw;
    const name = metaName ?? billerName ?? nameFromTitle(n.title);
    const amt = /Rp ([\d.,]+)/.exec(n.body);
    const total = typeof meta.totalDebited === 'string' ? meta.totalDebited : amt ? parseRp(amt[1]) : null;
    if (total === null) return raw;
    if (ok) return { title: `${name} berhasil didebet`, body: `${formatRp(total)} berhasil didebet untuk ${name}. Struk tersedia.`, lowFunds: false };
    const label = failureLabel({
      failureCode: str(meta.failureCode) as FailureCode | null,
      failureReason: /failed \((.+)\)\.?$/.exec(n.body)?.[1] ?? null,
    });
    return {
      title: `${name} gagal didebet`,
      body: `Autodebet ${formatRp(total)} untuk ${name} gagal${label === FAILURE_LABELS.UNKNOWN ? '' : ` (${label.toLowerCase()})`}. Tidak ada dana yang terpotong.`,
      lowFunds: false,
    };
  }
  return raw;
}
