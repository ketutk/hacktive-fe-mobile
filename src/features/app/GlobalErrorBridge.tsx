/**
 * MX-2: toast global untuk kegagalan latar belakang. Query yang sudah punya data lalu gagal di-refetch
 * tidak menampilkan banner di layar, jadi pengguna diberi tahu lewat toast (maks 1 per 6 detik).
 * Kegagalan sesi ditangani sheet "Sesi berakhir"; kegagalan pertama (belum ada data) ditangani banner per layar.
 *
 * `QueryCache.onError` berjalan di luar React, jadi langsung memanggil `useToastStore.getState().show(...)`.
 * Impor store langsung (bukan lewat barrel `src/ui`) agar tidak terjadi siklus impor
 * `src/api/queryClient.ts` → modul ini → UI.
 */
import { QueryCache } from '@tanstack/react-query';
import { useToastStore } from '../../stores/toast.store';
import { errorMessage, isNetworkError, isSessionError } from '../../utils/errors';

const THROTTLE_MS = 6000;
let last = 0;

/** QueryCache yang menampilkan toast untuk error refetch latar belakang. Dipakai saat membuat QueryClient. */
export const globalQueryCache = new QueryCache({
  onError: (error, query) => {
    if (query.state.data === undefined) return;
    if (isSessionError(error)) return;
    const now = Date.now();
    if (now - last < THROTTLE_MS) return;
    last = now;
    useToastStore
      .getState()
      .show(isNetworkError(error) ? 'Koneksi terputus. Data yang tampil mungkin belum terbaru.' : errorMessage(error, 'Gagal memperbarui data.'), 'error');
  },
});
