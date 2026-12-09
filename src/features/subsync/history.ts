/**
 * Turunan tampilan untuk Riwayat/Struk (M-12), Inbox (M-11), dan detail kegagalan (M-16). Murni, tanpa React.
 */
import type { NotificationDTO } from '../../api/notifications.api';
import type { FailureCode, TransactionDTO } from '../../api/transactions.api';
import type { MandateDTO } from '../../api/subscriptions.api';
import type { StatusTone } from '../../theme';
import { MONTHS_ID, MONTHS_ID_SHORT, diffDays, pad2, toDateKey, toWib } from '../../utils/date';
import type { ChipSpec } from './derive';

/** Chip status transaksi (M12-1), termasuk "Berhasil (dicoba ulang)". */
export function txChip(t: Pick<TransactionDTO, 'status' | 'retryCount'>): ChipSpec {
  switch (t.status) {
    case 'SUCCESS':
      return { label: t.retryCount > 0 ? 'Berhasil (dicoba ulang)' : 'Berhasil', tone: 'success' };
    case 'FAILED':
      return { label: 'Gagal', tone: 'danger' };
    case 'RETRY_QUEUE':
      return { label: 'Dicoba ulang', tone: 'warning' };
    default:
      return { label: 'Diproses', tone: 'neutral' };
  }
}

type FailureSource = Pick<TransactionDTO, 'failureReason'> & { failureCode?: FailureCode | null };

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
  if (/insufficient/i.test(reason)) return 'Saldo tidak cukup';
  if (/timeout|timed out/i.test(reason)) return 'Biller tidak merespons';
  if (/maintenance/i.test(reason)) return 'Biller sedang perbaikan';
  if (/block|suspend/i.test(reason)) return 'Rekening tidak dapat didebet';
  if (/unavailable/i.test(reason)) return FAILURE_LABELS.PARTNER_UNAVAILABLE;
  if (/reject/i.test(reason)) return FAILURE_LABELS.PARTNER_REJECTED;
  if (/retr(y|ies)/i.test(reason)) return FAILURE_LABELS.MAX_RETRY_EXCEEDED;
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

const ALERT_EVENTS = new Set(['PRICE_HIKE_ALERT', 'INACTIVITY_ALERT', 'DEBIT_FAILED']);

/** Pengingat = *_REMINDER; Peringatan = tarif naik, jarang dipakai, debet gagal; Struk = kategori transaksi. */
export function matchesNotifFilter(n: Pick<NotificationDTO, 'eventType' | 'category'>, f: NotifFilter): boolean {
  if (f === 'ALL') return true;
  if (f === 'REMINDER') return n.eventType.includes('REMINDER');
  if (f === 'ALERT') return ALERT_EVENTS.has(n.eventType);
  return n.category === 'TRANSACTION';
}

export type NotifKind = 'reminder' | 'priceHike' | 'inactivity' | 'success' | 'failed' | 'other';

export function notifKind(eventType: string): NotifKind {
  if (eventType.includes('REMINDER')) return 'reminder';
  if (eventType === 'PRICE_HIKE_ALERT') return 'priceHike';
  if (eventType === 'INACTIVITY_ALERT') return 'inactivity';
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
