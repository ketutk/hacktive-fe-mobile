import { useEffect, useState } from 'react';
import { DEFAULT_CONTENT } from '../features/content/defaults';
import type { ContentKind, ContentMap, ContentOrigin } from '../features/content/types';
import { remoteContent } from '../services/remote-content';

export interface RemoteContent<K extends ContentKind> {
  data: ContentMap[K];
  origin: ContentOrigin;
}

function initial<K extends ContentKind>(kind: K): RemoteContent<K> {
  const cached = remoteContent.peek(kind);
  return cached ? { data: cached, origin: 'remote' } : { data: DEFAULT_CONTENT[kind], origin: 'default' };
}

/**
 * Konten promo login / Pusat Bantuan. Tidak pernah memblokir: render pertama langsung berisi konten bawaan
 * (atau hasil terakhir yang sudah dimuat), lalu diganti bila Firestore berhasil dan isinya valid.
 * Tidak ada status loading/error, karena kegagalan cukup berarti "tetap pakai bawaan".
 */
export function useRemoteContent<K extends ContentKind>(kind: K): RemoteContent<K> {
  const [state, setState] = useState<RemoteContent<K>>(() => initial(kind));

  useEffect(() => {
    let alive = true;
    void remoteContent.load(kind).then((value) => {
      if (alive && value) setState({ data: value, origin: 'remote' });
    });
    return () => {
      alive = false;
    };
  }, [kind]);

  return state;
}
