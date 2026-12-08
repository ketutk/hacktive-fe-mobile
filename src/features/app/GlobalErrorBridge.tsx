/**
 * MX-2: toast global untuk kegagalan latar belakang. Query yang sudah punya data lalu gagal di-refetch
 * tidak menampilkan banner di layar, jadi pengguna diberi tahu lewat toast (maks 1 per 6 detik).
 * Kegagalan sesi ditangani sheet "Sesi berakhir"; kegagalan pertama (belum ada data) ditangani banner per layar.
 */
import { QueryCache, type Query } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useToast } from '../../ui';
import { errorMessage, isNetworkError, isSessionError } from '../../utils/errors';

type Sink = (error: unknown, query: Query<unknown, unknown, unknown>) => void;
let sink: Sink | null = null;

/** QueryCache yang meneruskan error ke bridge. Dipakai saat membuat QueryClient. */
export const globalQueryCache = new QueryCache({ onError: (error, query) => sink?.(error, query as unknown as Query<unknown, unknown, unknown>) });

const THROTTLE_MS = 6000;

export function GlobalErrorBridge() {
  const toast = useToast();
  useEffect(() => {
    let last = 0;
    sink = (error, query) => {
      if (query.state.data === undefined) return;
      if (isSessionError(error)) return;
      const now = Date.now();
      if (now - last < THROTTLE_MS) return;
      last = now;
      toast.show(isNetworkError(error) ? 'Koneksi terputus. Data yang tampil mungkin belum terbaru.' : errorMessage(error, 'Gagal memperbarui data.'), 'error');
    };
    return () => {
      sink = null;
    };
  }, [toast]);
  return null;
}
