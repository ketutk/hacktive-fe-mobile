import { QueryClient } from '@tanstack/react-query';
import { globalQueryCache } from '../features/app/GlobalErrorBridge';
import { QUERY_STALE_MS } from '../hooks/useScreenRefresh';

/**
 * QueryClient tunggal aplikasi. Diletakkan di modul sendiri (bukan di `app/_layout.tsx`) supaya store
 * Zustand di luar React (mis. auth store: `queryClient.clear()` saat logout) bisa memakainya.
 */
export const queryClient = new QueryClient({
  queryCache: globalQueryCache,
  defaultOptions: { queries: { retry: 1, staleTime: QUERY_STALE_MS } },
});
