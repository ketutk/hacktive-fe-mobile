/**
 * Pemilih mock vs API (backlog F0-10, I-18).
 *  - EXPO_PUBLIC_USE_MOCK=true            → semua modul memakai mock (juga untuk build demo offline).
 *  - EXPO_PUBLIC_USE_MOCK=false           → semua modul memakai API asli.
 *  - tidak diisi                          → mock di build development (`__DEV__`), API asli di build rilis,
 *                                           supaya build rilis tidak diam-diam memakai data palsu.
 *  - EXPO_PUBLIC_MOCK_MODULES=a,b         → saat USE_MOCK=false, modul yang tetap mock (integrasi bertahap).
 *    `auth` di daftar ini berarti SEMUA modul mock: tanpa login BE asli tidak ada token, jadi modul API
 *    lain pasti gagal 401. Modul data saling merujuk ID (mandat ↔ rekening ↔ transaksi ↔ notifikasi),
 *    jadi campuran mock/API hanya untuk mengisolasi satu layar saat debug, bukan untuk demo.
 */
export type DataModule = 'auth' | 'accounts' | 'billers' | 'subscriptions' | 'notifications' | 'transactions';

declare const __DEV__: boolean | undefined;
const IS_DEV = typeof __DEV__ === 'undefined' ? true : __DEV__;

export function resolveUseMock(flag: string | undefined, isDev: boolean): boolean {
  const v = (flag ?? '').trim().toLowerCase();
  if (v === 'true') return true;
  if (v === 'false') return false;
  return isDev;
}

export const USE_MOCK = resolveUseMock(process.env.EXPO_PUBLIC_USE_MOCK, IS_DEV);

export const DATA_MODULES: readonly DataModule[] = ['auth', 'accounts', 'billers', 'subscriptions', 'notifications', 'transactions'];

/** Daftar modul mock dari `EXPO_PUBLIC_MOCK_MODULES`. Nama tak dikenal masuk `unknown` (diberi peringatan di dev). */
export function resolveMockModules(useMock: boolean, list: string | undefined): { modules: Set<DataModule>; unknown: string[] } {
  if (useMock) return { modules: new Set(DATA_MODULES), unknown: [] };
  const names = String(list ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const unknown = names.filter((n) => !(DATA_MODULES as readonly string[]).includes(n));
  const modules = new Set(names.filter((n): n is DataModule => (DATA_MODULES as readonly string[]).includes(n)));
  if (modules.has('auth')) return { modules: new Set(DATA_MODULES), unknown };
  return { modules, unknown };
}

const RESOLVED = resolveMockModules(USE_MOCK, process.env.EXPO_PUBLIC_MOCK_MODULES);
if (IS_DEV && RESOLVED.unknown.length > 0) {
  console.warn(`EXPO_PUBLIC_MOCK_MODULES: modul tidak dikenal diabaikan: ${RESOLVED.unknown.join(', ')}. Pilihan: ${DATA_MODULES.join(', ')}`);
}

export function isMock(module: DataModule): boolean {
  return RESOLVED.modules.has(module);
}
