/**
 * Pemilih mock vs API (backlog F0-10, I-18).
 *  - EXPO_PUBLIC_USE_MOCK=true            → semua modul memakai mock (juga untuk build demo offline).
 *  - EXPO_PUBLIC_USE_MOCK=false           → semua modul memakai API asli.
 *  - tidak diisi                          → mock di build development (`__DEV__`), API asli di build rilis,
 *                                           supaya build rilis tidak diam-diam memakai data palsu.
 *  - EXPO_PUBLIC_MOCK_MODULES=a,b         → saat USE_MOCK=false, modul yang tetap mock (integrasi bertahap).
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

const MOCK_MODULES = new Set(
  String(process.env.EXPO_PUBLIC_MOCK_MODULES ?? '')
    .split(',')
    .map((s: string) => s.trim())
    .filter(Boolean)
);

export function isMock(module: DataModule): boolean {
  return USE_MOCK || MOCK_MODULES.has(module);
}
