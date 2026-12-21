/**
 * Dari dokumen mentah ke daftar yang siap tampil: validasi, saring aktif dan rentang tanggal, urutkan, batasi.
 * Murni, tanpa React dan tanpa Firebase.
 */
import type { ContentKind, ContentMap, RawContentDoc } from './types';
import { parseBanner, parseContact, parseFaq, type Scheduled } from './validate';

/** Jumlah maksimum yang ditampilkan per jenis. */
export const CONTENT_MAX_ITEMS: Record<ContentKind, number> = {
  loginBanners: 5,
  helpFaq: 20,
  helpContacts: 5,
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

/**
 * Hasil `null` berarti "pakai konten bawaan": tidak ada dokumen yang lolos, jadi layar tidak pernah kosong.
 */
export function parseContent<K extends ContentKind>(kind: K, docs: RawContentDoc[], now: Date): ContentMap[K] | null {
  const max = CONTENT_MAX_ITEMS[kind];
  let out: ContentMap[ContentKind];
  if (kind === 'loginBanners') out = selectVisible(compact(docs.map(parseBanner)), now, max);
  else if (kind === 'helpFaq') out = selectVisible(compact(docs.map(parseFaq)), now, max);
  else out = selectVisible(compact(docs.map(parseContact)), now, max);
  return out.length ? (out as ContentMap[K]) : null;
}
