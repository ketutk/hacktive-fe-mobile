import type { ReactNode } from 'react';
import { EmptyState } from '../molecules/EmptyState';
import type { IconName } from '../atoms/Icon';
import { ErrorBanner } from '../molecules/ErrorBanner';
import { SkeletonRows } from '../molecules/SkeletonRows';

/** Bagian UseQueryResult yang dibutuhkan; objek gabungan beberapa query juga boleh. */
export interface QueryLike<T> {
  data: T | undefined;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

export type QueryPhase = 'error' | 'loading' | 'empty' | 'ready';

export interface QueryEmpty {
  icon?: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}

/**
 * Urutan keadaan: error → loading → kosong → isi.
 * Error hanya menggantikan isi bila belum ada data sama sekali. Refetch yang gagal saat data lama masih ada
 * tetap menampilkan data lama; pengguna diberi tahu lewat toast global (MX-2, `GlobalErrorBridge`).
 * `data === undefined` dianggap loading agar query yang belum jalan tidak menampilkan isi kosong.
 */
export function queryPhase<T>(q: QueryLike<T>, isEmpty?: (data: T) => boolean): QueryPhase {
  if (q.isError && q.data === undefined) return 'error';
  if (q.isLoading || q.data === undefined) return 'loading';
  if (isEmpty?.(q.data)) return 'empty';
  return 'ready';
}

export interface QueryStateViewProps {
  phase: Exclude<QueryPhase, 'ready'>;
  error?: unknown;
  errorTitle: string;
  /** Pesan bila `error` bukan ApiError (mis. tautan dengan ID tidak valid). */
  errorFallback?: string;
  onRetry?: () => void;
  skeleton?: ReactNode;
  empty?: QueryEmpty;
}

/** Tampilan untuk keadaan non-isi. Dipakai QueryContent dan `ListEmptyComponent` organism daftar. */
export function QueryStateView({ phase, error, errorTitle, errorFallback, onRetry, skeleton, empty }: QueryStateViewProps) {
  if (phase === 'error') return <ErrorBanner title={errorTitle} error={error} fallback={errorFallback} onRetry={onRetry} />;
  if (phase === 'loading') return <>{skeleton ?? <SkeletonRows />}</>;
  return empty ? <EmptyState {...empty} /> : null;
}

export interface QueryContentProps<T> {
  query: QueryLike<T>;
  /** Judul ErrorBanner, mis. "Riwayat belum bisa dimuat". */
  errorTitle: string;
  /** Placeholder pemuatan; bawaan `<SkeletonRows />`. */
  skeleton?: ReactNode;
  /** Penentu kosong; tanpa ini keadaan kosong tidak pernah muncul. */
  isEmpty?: (data: T) => boolean;
  empty?: QueryEmpty;
  /** Dipanggil hanya saat data siap; menerima data yang sudah pasti terdefinisi. */
  children: (data: T) => ReactNode;
}

/**
 * Organism · menyatukan pola 4 keadaan (temuan T3) untuk satu query.
 * Hanya membaca status query; refetch dipicu tombol "Coba lagi" milik ErrorBanner.
 */
export function QueryContent<T>({ query, errorTitle, skeleton, isEmpty, empty, children }: QueryContentProps<T>) {
  const phase = queryPhase(query, isEmpty);
  if (phase === 'ready') return <>{children(query.data as T)}</>;
  return <QueryStateView phase={phase} error={query.error} errorTitle={errorTitle} onRetry={() => void query.refetch()} skeleton={skeleton} empty={empty} />;
}
