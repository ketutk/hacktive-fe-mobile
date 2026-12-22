/**
 * Validasi dokumen konten dari Firestore. Murni, tanpa React dan tanpa Firebase.
 * Prinsip: dokumen yang meragukan dibuang utuh (bukan diperbaiki), supaya konten yang salah ketik atau disusupi
 * tidak pernah tampil di aplikasi bank. Teks selalu polos; tautan di teks ditolak; kontak hanya pola yang diizinkan.
 */
import {
  CONTENT_SCHEMA_VERSION,
  type FaqEntry,
  type GeoPosition,
  type HelpContact,
  type HelpLocation,
  type LoginBanner,
  PROMO_DESIGNS,
  type PromoDesign,
  type RawContentDoc,
} from './types';

/** Kolom penjadwalan yang dipakai `select.ts`, dibuang sebelum sampai ke UI. */
export interface Scheduled {
  order: number;
  startAt?: Date;
  endAt?: Date;
  active: boolean;
}

export const TEXT_LIMITS = {
  bannerTitle: 60,
  bannerSubtitle: 90,
  bannerPeriod: 24,
  faqQuestion: 120,
  faqAnswer: 600,
  contactLabel: 40,
  contactHours: 40,
  locationName: 60,
  locationAddress: 160,
  locationHours: 40,
} as const;

/** Domain email kontak yang boleh tampil (termasuk subdomainnya). */
export const EMAIL_DOMAIN_ALLOWLIST: readonly string[] = ['bni.co.id'];

const INVALID = Symbol('invalid');
type Maybe<T> = T | typeof INVALID;

// Karakter kontrol selain baris baru dan tab, serta karakter arah teks yang bisa dipakai menyamarkan isi.
const CONTROL_CHARS = /[\u0000-\u0008\u000B-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/;
// Apa pun yang mirip alamat web ("bit.ly", "promo.xyz/abc", "www."). Angka seperti "Rp1.500" atau "08.00" tidak kena.
const URL_LIKE = /(https?:\/\/|www\.|\b[a-z0-9-]{2,}\.[a-z]{2,}\b)/i;

/**
 * Teks polos. Konsol Firebase tidak bisa mengetik baris baru, jadi `\n` yang diketik sebagai dua karakter
 * diubah menjadi baris baru (hanya bila `multiline`).
 */
function text(v: unknown, max: number, opts: { multiline?: boolean; optional?: boolean } = {}): Maybe<string | undefined> {
  if (v === undefined || v === null || v === '') return opts.optional ? undefined : INVALID;
  if (typeof v !== 'string') return INVALID;
  let s = v.replace(/\r\n?/g, '\n');
  if (opts.multiline) s = s.replace(/\\n/g, '\n');
  if (!opts.multiline && s.includes('\n')) return INVALID;
  s = s
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim();
  if (!s) return opts.optional ? undefined : INVALID;
  if (s.length > max || CONTROL_CHARS.test(s) || URL_LIKE.test(s)) return INVALID;
  return s;
}

function num(v: unknown): Maybe<number> {
  return typeof v === 'number' && Number.isFinite(v) ? v : INVALID;
}

function bool(v: unknown): Maybe<boolean> {
  return typeof v === 'boolean' ? v : INVALID;
}

/** Timestamp Firestore (SDK: `toDate()`; bentuk `{ seconds }`), `Date`, atau string ISO. Kosong = tidak dibatasi. */
export function toDateValue(v: unknown): Maybe<Date | undefined> {
  if (v === undefined || v === null || v === '') return undefined;
  let d: Date | null = null;
  if (v instanceof Date) d = v;
  else if (typeof v === 'string') d = new Date(v);
  else if (typeof v === 'object') {
    const o = v as { toDate?: unknown; seconds?: unknown };
    if (typeof o.toDate === 'function') {
      const out = (o.toDate as () => unknown)();
      d = out instanceof Date ? out : null;
    } else if (typeof o.seconds === 'number') d = new Date(o.seconds * 1000);
  }
  return d && Number.isFinite(d.getTime()) ? d : INVALID;
}

function schedule(data: Record<string, unknown>): Maybe<Scheduled> {
  if (data.schemaVersion !== CONTENT_SCHEMA_VERSION) return INVALID;
  const order = num(data.order);
  const active = bool(data.active);
  const startAt = toDateValue(data.startAt);
  const endAt = toDateValue(data.endAt);
  if (order === INVALID || active === INVALID || startAt === INVALID || endAt === INVALID) return INVALID;
  if (startAt && endAt && endAt.getTime() <= startAt.getTime()) return INVALID;
  return { order, active, startAt, endAt };
}

function validId(id: unknown): id is string {
  return typeof id === 'string' && id.length > 0 && id.length <= 128;
}

/** Judul dibatasi jumlah barisnya supaya tinggi hero stabil antar slide. Bawaan tetap 2 baris supaya terbaca APK lama. */
export const BANNER_TITLE_LINES = { default: 2, promo: 3 } as const;

/** Kosong atau `default` = desain bawaan. Nama lain harus dikenal aplikasi ini. */
function bannerDesign(v: unknown): Maybe<PromoDesign | undefined> {
  if (v === undefined || v === null || v === '' || v === 'default') return undefined;
  return PROMO_DESIGNS.find((d) => d === v) ?? INVALID;
}

export function parseBanner(doc: RawContentDoc): (LoginBanner & Scheduled) | null {
  if (!validId(doc.id)) return null;
  const s = schedule(doc.data);
  const title = text(doc.data.title, TEXT_LIMITS.bannerTitle, { multiline: true });
  const subtitle = text(doc.data.subtitle, TEXT_LIMITS.bannerSubtitle);
  const periodLabel = text(doc.data.periodLabel, TEXT_LIMITS.bannerPeriod, { optional: true });
  const design = bannerDesign(doc.data.design);
  if (s === INVALID || title === INVALID || !title || subtitle === INVALID || !subtitle || periodLabel === INVALID || design === INVALID) return null;
  if (title.split('\n').length > (design ? BANNER_TITLE_LINES.promo : BANNER_TITLE_LINES.default)) return null;
  return { id: doc.id, title, subtitle, ...(periodLabel ? { periodLabel } : {}), ...(design ? { design } : {}), ...s };
}

export function parseFaq(doc: RawContentDoc): (FaqEntry & Scheduled) | null {
  if (!validId(doc.id)) return null;
  const s = schedule(doc.data);
  const question = text(doc.data.question, TEXT_LIMITS.faqQuestion);
  const answer = text(doc.data.answer, TEXT_LIMITS.faqAnswer, { multiline: true });
  if (s === INVALID || question === INVALID || !question || answer === INVALID || !answer) return null;
  return { id: doc.id, question, answer, ...s };
}

/** Nomor telepon: angka, spasi, dan `+` di depan; 5–15 digit. Mengembalikan bentuk yang dirapikan. */
export function normalizePhone(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim().replace(/\s+/g, ' ');
  if (!/^\+?[0-9][0-9 ]*$/.test(s)) return null;
  const digits = s.replace(/\D/g, '').length;
  return digits >= 5 && digits <= 15 ? s : null;
}

/** Email dengan domain di `EMAIL_DOMAIN_ALLOWLIST` (persis, atau subdomainnya). */
export function normalizeEmail(v: unknown, allowlist: readonly string[] = EMAIL_DOMAIN_ALLOWLIST): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim().toLowerCase();
  const m = /^[a-z0-9._%+-]+@([a-z0-9-]+(\.[a-z0-9-]+)+)$/.exec(s);
  if (!m) return null;
  const domain = m[1];
  return allowlist.some((d) => domain === d || domain.endsWith('.' + d)) ? s : null;
}

export function parseContact(doc: RawContentDoc): (HelpContact & Scheduled) | null {
  if (!validId(doc.id)) return null;
  const s = schedule(doc.data);
  const label = text(doc.data.label, TEXT_LIMITS.contactLabel);
  const hours = text(doc.data.hours, TEXT_LIMITS.contactHours, { optional: true });
  if (s === INVALID || label === INVALID || !label || hours === INVALID) return null;
  const type = doc.data.type;
  const value = type === 'phone' ? normalizePhone(doc.data.value) : type === 'email' ? normalizeEmail(doc.data.value) : null;
  if (!value || (type !== 'phone' && type !== 'email')) return null;
  return { id: doc.id, label, type, value, ...(hours ? { hours } : {}), ...s };
}

/** Tautan untuk menghubungi kontak yang sudah lolos validasi. Telepon: hanya digit (dan `+`). */
export function contactHref(c: Pick<HelpContact, 'type' | 'value'>): string {
  if (c.type === 'phone') return 'tel:' + c.value.replace(/[^\d+]/g, '');
  return 'mailto:' + c.value;
}

/** Kotak wilayah Indonesia. Sekaligus menolak lintang dan bujur yang tertukar, karena rentangnya tidak beririsan. */
export const INDONESIA_BOUNDS = { minLat: -11.5, maxLat: 6.5, minLng: 94.5, maxLng: 141.5 } as const;

/** Geopoint Firestore (SDK: getter `latitude`/`longitude`) atau objek biasa. Di luar Indonesia = `null`. */
export function normalizePosition(v: unknown): GeoPosition | null {
  if (typeof v !== 'object' || v === null) return null;
  const { latitude, longitude } = v as { latitude?: unknown; longitude?: unknown };
  const lat = num(latitude);
  const lng = num(longitude);
  if (lat === INVALID || lng === INVALID) return null;
  const b = INDONESIA_BOUNDS;
  if (lat < b.minLat || lat > b.maxLat || lng < b.minLng || lng > b.maxLng) return null;
  return { latitude: lat, longitude: lng };
}

export function parseLocation(doc: RawContentDoc): (HelpLocation & Scheduled) | null {
  if (!validId(doc.id)) return null;
  const s = schedule(doc.data);
  const name = text(doc.data.name, TEXT_LIMITS.locationName);
  const address = text(doc.data.address, TEXT_LIMITS.locationAddress);
  const hours = text(doc.data.hours, TEXT_LIMITS.locationHours, { optional: true });
  if (s === INVALID || name === INVALID || !name || address === INVALID || !address || hours === INVALID) return null;
  const type = doc.data.type;
  const position = normalizePosition(doc.data.position);
  if (!position || (type !== 'branch' && type !== 'atm')) return null;
  return { id: doc.id, name, type, address, position, ...(hours ? { hours } : {}), ...s };
}
