/**
 * Dari dokumen mentah ke daftar yang siap tampil: validasi, saring aktif dan rentang tanggal, urutkan, batasi.
 * Murni, tanpa React dan tanpa Firebase.
 */
import type { ContentKind, ContentMap, RawContentDoc } from './types';
import { parseBanner, parseContact, parseFaq, parseLocation, type Scheduled } from './validate';

/** Jumlah maksimum yang ditampilkan per jenis. */
export const CONTENT_MAX_ITEMS: Record<ContentKind, number> = {
  loginBanners: 5,
  helpFaq: 20,
  helpContacts: 5,
  helpLocations: 20,
};

/** Saring yang aktif dan sedang dalam rentang tayang, urutkan menurut `order` (lalu `id`), buang kolom penjadwalan. */
export function selectVisible<T extends Scheduled & { id: string }>(items: T[], now: Date, max: number): Omit<T, keyof Scheduled>[] {
  const t = now.getTime();
  return items
    .filter((i) => i.active && (!i.startAt || i.startAt.getTime() <= t) && (!i.endAt || t < i.endAt.getTime()))
    .sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .slice(0, max)
    .map(({ order: _o, active: _a, startAt: _s, endAt: _e, ...rest }) => rest);
}

function compact<T>(xs: (T | null)[]): T[] {
  return xs.filter((x): x is T => x !== null);
}

/** Satu pengurai per jenis; jenis baru yang lupa didaftarkan langsung gagal di pemeriksaan tipe. */
const PARSERS: { [K in ContentKind]: (docs: RawContentDoc[], now: Date) => ContentMap[K] } = {
  loginBanners: (docs, now) => selectVisible(compact(docs.map(parseBanner)), now, CONTENT_MAX_ITEMS.loginBanners),
  helpFaq: (docs, now) => selectVisible(compact(docs.map(parseFaq)), now, CONTENT_MAX_ITEMS.helpFaq),
  helpContacts: (docs, now) => selectVisible(compact(docs.map(parseContact)), now, CONTENT_MAX_ITEMS.helpContacts),
  helpLocations: (docs, now) => selectVisible(compact(docs.map(parseLocation)), now, CONTENT_MAX_ITEMS.helpLocations),
};

/**
 * Hasil `null` berarti "pakai konten bawaan": tidak ada dokumen yang lolos, jadi layar tidak pernah kosong.
 */
export function parseContent<K extends ContentKind>(kind: K, docs: RawContentDoc[], now: Date): ContentMap[K] | null {
  const out = PARSERS[kind](docs, now);
  return out.length ? out : null;
}
