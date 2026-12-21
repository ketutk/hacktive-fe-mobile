/**
 * Kapan konten jarak jauh aktif (K-F4). Murni; pembacaan `process.env` dilakukan pemanggil karena Expo hanya
 * menanam `EXPO_PUBLIC_*` yang ditulis langsung (`process.env.EXPO_PUBLIC_X`).
 */

/** Konfigurasi Web app Firebase yang dibutuhkan untuk membaca Firestore. Bukan rahasia; pelindungnya aturan Firestore. */
export interface FirebaseWebConfig {
  apiKey: string;
  projectId: string;
  appId: string;
}

/** `null` bila salah satu nilai kosong: fitur dianggap mati, bukan error. */
export function readFirebaseConfig(env: { apiKey?: string; projectId?: string; appId?: string }): FirebaseWebConfig | null {
  const apiKey = (env.apiKey ?? '').trim();
  const projectId = (env.projectId ?? '').trim();
  const appId = (env.appId ?? '').trim();
  return apiKey && projectId && appId ? { apiKey, projectId, appId } : null;
}

/**
 * `EXPO_PUBLIC_REMOTE_CONTENT`:
 *  - `false` → selalu mati.
 *  - `true`  → hidup bila konfigurasi Firebase lengkap.
 *  - kosong  → hidup di mode API, mati di mode mock (demo offline dan smoke test tidak bergantung internet).
 */
export function resolveRemoteContentEnabled(flag: string | undefined, useMock: boolean, hasConfig: boolean): boolean {
  const v = (flag ?? '').trim().toLowerCase();
  if (v === 'false' || !hasConfig) return false;
  if (v === 'true') return true;
  return !useMock;
}
