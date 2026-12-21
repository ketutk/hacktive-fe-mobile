/**
 * Pemuat konten jarak jauh: batas waktu, cache memori, dan penggabungan permintaan yang sama.
 * Tidak mengimpor Firebase: sumber data disuntikkan (SDK atau REST), jadi modul ini bisa diuji di Node.
 * Sengaja di luar React Query: kegagalannya tidak boleh memicu toast "Koneksi terputus" dan tidak ikut
 * terhapus oleh `queryClient.clear()` saat login/logout.
 */
import { parseContent } from '../features/content/select';
import { CONTENT_COLLECTIONS, type ContentKind, type ContentMap, type RawContentDoc } from '../features/content/types';

/** Batas jumlah dokumen per permintaan. Harus sama dengan `request.query.limit` di `firestore.rules`. */
export const REMOTE_QUERY_LIMIT = 20;

export interface RemoteContentSource {
  list(collection: string, limit: number): Promise<RawContentDoc[]>;
}

export interface RemoteContentOptions {
  /** `null` = fitur mati: pemuat langsung mengembalikan `null` tanpa jaringan. */
  getSource: () => RemoteContentSource | null;
  /** Jam untuk rentang tayang (`startAt`/`endAt`). */
  now: () => Date;
  /** Jam untuk umur cache (default `Date.now`). */
  clock?: () => number;
  timeoutMs?: number;
  ttlMs?: number;
  onError?: (kind: ContentKind, error: unknown) => void;
}

export interface RemoteContentService {
  /** Nilai terakhir yang berhasil dimuat (boleh sudah tua), atau `null`. */
  peek<K extends ContentKind>(kind: K): ContentMap[K] | null;
  /** Muat bila cache kosong/kedaluwarsa. `null` = pakai konten bawaan (mati, gagal, lambat, atau tidak ada yang valid). */
  load<K extends ContentKind>(kind: K): Promise<ContentMap[K] | null>;
  clear(): void;
}

export class ContentTimeoutError extends Error {
  constructor(ms: number) {
    super(`Konten jarak jauh tidak merespons dalam ${ms} ms`);
    this.name = 'ContentTimeoutError';
  }
}

export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ContentTimeoutError(ms)), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

export function createRemoteContentService(opts: RemoteContentOptions): RemoteContentService {
  const timeoutMs = opts.timeoutMs ?? 4000;
  const ttlMs = opts.ttlMs ?? 10 * 60 * 1000;
  const clock = opts.clock ?? Date.now;
  const cache = new Map<ContentKind, { at: number; value: unknown }>();
  const inflight = new Map<ContentKind, Promise<unknown>>();

  function peek<K extends ContentKind>(kind: K): ContentMap[K] | null {
    return (cache.get(kind)?.value as ContentMap[K] | undefined) ?? null;
  }

  async function fetchKind<K extends ContentKind>(kind: K): Promise<ContentMap[K] | null> {
    const source = opts.getSource();
    if (!source) return null;
    try {
      const docs = await withTimeout(source.list(CONTENT_COLLECTIONS[kind], REMOTE_QUERY_LIMIT), timeoutMs);
      const value = parseContent(kind, Array.isArray(docs) ? docs : [], opts.now());
      if (value) cache.set(kind, { at: clock(), value });
      return value;
    } catch (e) {
      opts.onError?.(kind, e);
      return null;
    }
  }

  function load<K extends ContentKind>(kind: K): Promise<ContentMap[K] | null> {
    const hit = cache.get(kind);
    if (hit && clock() - hit.at < ttlMs) return Promise.resolve(hit.value as ContentMap[K]);
    const running = inflight.get(kind) as Promise<ContentMap[K] | null> | undefined;
    if (running) return running;
    const p = fetchKind(kind).finally(() => inflight.delete(kind));
    inflight.set(kind, p);
    return p;
  }

  return {
    peek,
    load,
    clear: () => {
      cache.clear();
      inflight.clear();
    },
  };
}
