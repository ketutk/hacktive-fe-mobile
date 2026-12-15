/**
 * Data layar tetap segar dengan BE asli (I-10/I-B, T-4):
 *  - `useAppStateFocus`: React Query menganggap app "fokus" mengikuti AppState, jadi query basi
 *    di-refetch saat app kembali ke depan (di RN tidak ada event window focus).
 *  - `useScreenRefresh`: refetch query basi saat layar kembali difokuskan (tab/back tetap terpasang,
 *    jadi tanpa ini notifikasi baru tidak muncul) + `RefreshControl` untuk tarik-untuk-muat-ulang.
 */
import { focusManager, type UseQueryResult } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, RefreshControl } from 'react-native';
import { palette } from '../theme';

/** `staleTime` default React Query app (dipakai `_layout.tsx`). */
export const QUERY_STALE_MS = 15_000;

export function useAppStateFocus() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (s) => focusManager.setFocused(s === 'active'));
    return () => sub.remove();
  }, []);
}

type Refetchable = Pick<UseQueryResult, 'refetch' | 'dataUpdatedAt' | 'isError'> & { isEnabled?: boolean };

/**
 * Dihitung saat fokus, bukan dari `isStale` hasil render terakhir: layar di belakang tumpukan tidak
 * di-render ulang, jadi `isStale` miliknya bisa tetap `false` walau datanya sudah lama (I-E).
 */
export function needsRefetch(q: Refetchable): boolean {
  return q.isError || Date.now() - q.dataUpdatedAt >= QUERY_STALE_MS;
}

export function useScreenRefresh(queries: Refetchable[]) {
  const ref = useRef(queries);
  ref.current = queries;
  const mounted = useRef(false);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      // Fokus pertama = mount; query sudah dimuat oleh useQuery sendiri.
      if (!mounted.current) {
        mounted.current = true;
        return;
      }
      for (const q of ref.current) if (q.isEnabled !== false && needsRefetch(q)) void q.refetch();
    }, [])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all(ref.current.filter((q) => q.isEnabled !== false).map((q) => q.refetch()));
    } finally {
      setRefreshing(false);
    }
  }, []);

  return <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} colors={[palette.teal700]} tintColor={palette.teal700} />;
}
