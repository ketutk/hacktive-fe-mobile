import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_CONTENT } from '../features/content/defaults';
import type { ContentKind, ContentMap, ContentOrigin } from '../features/content/types';
import { remoteContent } from '../services/remote-content';

export interface RemoteContentState<K extends ContentKind> {
  data: ContentMap[K];
  origin: ContentOrigin;
}

export interface RemoteContent<K extends ContentKind> extends RemoteContentState<K> {
  /** Permintaan pertama masih berjalan. Hanya perlu untuk jenis yang konten bawaannya kosong (`helpLocations`). */
  loading: boolean;
  /** Coba muat lagi, mis. setelah koneksi kembali. */
  reload: () => void;
}

function initial<K extends ContentKind>(kind: K): RemoteContentState<K> {
  const cached = remoteContent.peek(kind);
  return cached ? { data: cached, origin: 'remote' } : { data: DEFAULT_CONTENT[kind], origin: 'default' };
}

/**
 * Konten promo login / Pusat Bantuan. Tidak pernah memblokir: render pertama langsung berisi konten bawaan
 * (atau hasil terakhir yang sudah dimuat), lalu diganti bila Firestore berhasil dan isinya valid.
 * Tidak ada status error, karena kegagalan cukup berarti "tetap pakai bawaan".
 */
export function useRemoteContent<K extends ContentKind>(kind: K): RemoteContent<K> {
  const [state, setState] = useState<RemoteContentState<K>>(() => initial(kind));
  const [loading, setLoading] = useState(() => remoteContent.peek(kind) === null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    void remoteContent.load(kind).then((value) => {
      if (!alive) return;
      if (value) setState({ data: value, origin: 'remote' });
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [kind, attempt]);

  const reload = useCallback(() => {
    setLoading(true);
    setAttempt((n) => n + 1);
  }, []);

  return { ...state, loading, reload };
}
