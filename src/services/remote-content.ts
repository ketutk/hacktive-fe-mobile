/**
 * Instans pemuat konten jarak jauh untuk aplikasi. Hanya diimpor dari UI (hook), tidak dari `src/data`,
 * `src/mocks`, atau modul yang di-bundle smoke test, supaya SDK Firebase tidak ikut ke sana.
 */
import { USE_MOCK } from '../data/config';
import { readFirebaseConfig, resolveRemoteContentEnabled } from '../features/content/config';
import { getNow } from '../utils/clock';
import { createRemoteContentService, type RemoteContentSource } from './remote-content.service';

declare const __DEV__: boolean | undefined;

// Ditulis langsung supaya Expo menanam nilainya saat bundling.
const firebaseConfig = readFirebaseConfig({
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
});

export const REMOTE_CONTENT_ENABLED = resolveRemoteContentEnabled(process.env.EXPO_PUBLIC_REMOTE_CONTENT, USE_MOCK, firebaseConfig !== null);

let source: RemoteContentSource | null = null;

/**
 * Sumber data Firestore, dibuat saat konten pertama kali diminta. `require` di dalam fungsi membuat Metro
 * baru mengeksekusi SDK Firebase di titik ini, bukan saat aplikasi mulai. Fitur mati = `null`, tanpa jaringan.
 */
function getRemoteContentSource(): RemoteContentSource | null {
  if (!REMOTE_CONTENT_ENABLED || !firebaseConfig) return null;
  if (!source) {
    const { createFirestoreContentSource } = require('./firebase') as typeof import('./firebase');
    source = createFirestoreContentSource(firebaseConfig);
  }
  return source;
}

export const remoteContent = createRemoteContentService({
  getSource: getRemoteContentSource,
  now: getNow,
  onError: (kind, e) => {
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn(`[konten] ${kind} memakai bawaan:`, e instanceof Error ? e.message : e);
  },
});
