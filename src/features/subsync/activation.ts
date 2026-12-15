/**
 * Helper murni untuk alur aktivasi (M-05…M-08): label input per biller, keyboard, tanggal tagih,
 * dan deskripsi biller. Tanpa React supaya mudah dites.
 */
import type { BillerCategory, CustomerBiller } from '../../api/billers.api';
import { categoryLabels } from '../../theme';
import { clampBillingDay, diffDays, formatDate, formatTime, toDateKey, toWib } from '../../utils/date';

export const BILLER_CATEGORY_LABEL: Record<BillerCategory, string> = {
  STREAMING: categoryLabels.STREAMING,
  SAAS: categoryLabels.SAAS,
  UTILITIES: categoryLabels.UTILITIES,
  TELCO: categoryLabels.TELCO,
};

export const natureLabel = (b: Pick<CustomerBiller, 'billingNature'>) => (b.billingNature === 'FIXED' ? 'Nominal tetap' : 'Nominal berubah');

/** "Streaming · Nominal tetap" */
export const billerSubtitle = (b: Pick<CustomerBiller, 'category' | 'billingNature'>) => `${BILLER_CATEGORY_LABEL[b.category]} · ${natureLabel(b)}`;

export interface RefInput {
  /** Label di atas kolom: "Email akun Spotify". */
  label: string;
  placeholder: string;
  keyboardType: 'email-address' | 'number-pad' | 'default';
  /** Pesan saat format cocok / tidak cocok. */
  okMessage: string;
  badMessage: string;
  isEmail: boolean;
}

const EMAIL_HINT = '@';

/** Deteksi jenis ID dari regex validator BE (email vs digit), lalu susun label ramah (PRD M-06). */
export function refInputFor(b: Pick<CustomerBiller, 'displayName' | 'billerCode' | 'regexValidator'>): RefInput {
  const rx = b.regexValidator ?? '';
  const isEmail = rx.includes(EMAIL_HINT) || (!rx && /spotify|netflix|youtube|chatgpt|icloud|vidio/i.test(b.billerCode));
  if (isEmail) {
    const brand = b.displayName.split(' ')[0];
    return { label: `Email akun ${brand}`, placeholder: 'nama@email.com', keyboardType: 'email-address', okMessage: 'Format email sesuai', badMessage: 'Format email belum sesuai', isEmail: true };
  }
  const m = rx.match(/\{(\d+)(?:,(\d+))?\}/);
  const range = m ? (m[2] && m[2] !== m[1] ? `${m[1]}–${m[2]} digit` : `${m[1]} digit`) : null;
  const short = /^(PLN)/i.test(b.billerCode) ? 'PLN' : b.displayName.split(' ')[0];
  return {
    label: range ? `ID Pelanggan ${short} (${range})` : `ID Pelanggan ${short}`,
    placeholder: range ? `${range.replace(' digit', '')} angka` : 'Masukkan ID pelanggan',
    keyboardType: 'number-pad',
    okMessage: 'Format ID sesuai',
    badMessage: 'Format ID tidak sesuai',
    isEmail: false,
  };
}

/** Tanggal tagih yang disepakati PRD §4 untuk biller seed. */
const BILLING_DAY_BY_CODE: Record<string, number> = {
  SPOTIFY_PREM: 25,
  NETFLIX_STD: 28,
  PLN_POST: 20,
  TELKOM_INDI: 15,
};

/**
 * Tanggal tagih bulanan yang dikirim ke POST /subscriptions.
 * 1. `billingCycleDay` dari hasil inquiry (be-spec/BE-12.md), bila BE sudah mengirimnya.
 * 2. Tabel PRD §4 untuk biller seed.
 * 3. Tanggal hari ini (maks 28) supaya selalu valid di setiap bulan.
 */
export function billingDayFor(b: Pick<CustomerBiller, 'billerCode'>, now: Date, inquiryDay?: number | null): number {
  if (typeof inquiryDay === 'number' && Number.isInteger(inquiryDay) && inquiryDay >= 1 && inquiryDay <= 31) return inquiryDay;
  const known = BILLING_DAY_BY_CODE[b.billerCode];
  if (known) return known;
  const t = toWib(now);
  return clampBillingDay(t.year, t.month, Math.min(t.day, 28));
}

/**
 * Pesan biller MAINTENANCE untuk nasabah. `maintenanceUntil` (be-spec/BE-14.md) dipakai bila ada dan
 * masih di masa depan; tanpa itu, teks umum seperti sebelumnya.
 */
export function maintenanceMessage(b: Pick<CustomerBiller, 'maintenanceUntil'>, now: Date): string {
  const until = b.maintenanceUntil ? new Date(b.maintenanceUntil) : null;
  if (!until || Number.isNaN(until.getTime()) || until.getTime() <= now.getTime()) return 'Layanan sedang dalam perbaikan. Coba lagi nanti.';
  const sameDay = diffDays(toDateKey(toWib(now)), toDateKey(toWib(until))) === 0;
  return `Layanan sedang dalam perbaikan dan diperkirakan aktif kembali ${sameDay ? '' : `${formatDate(until)} `}pukul ${formatTime(until)}.`;
}
