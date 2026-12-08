/**
 * Pemilih mock vs API (backlog F0-10).
 *  - EXPO_PUBLIC_USE_MOCK=true (default)  → semua modul memakai mock.
 *  - EXPO_PUBLIC_USE_MOCK=false           → semua modul memakai API asli.
 *  - EXPO_PUBLIC_MOCK_MODULES=a,b         → saat USE_MOCK=false, modul yang tetap mock (integrasi bertahap).
 */
export type DataModule = 'auth' | 'accounts' | 'billers' | 'subscriptions' | 'notifications' | 'transactions';

export const USE_MOCK = String(process.env.EXPO_PUBLIC_USE_MOCK ?? 'true').toLowerCase() !== 'false';

const MOCK_MODULES = new Set(
  String(process.env.EXPO_PUBLIC_MOCK_MODULES ?? '')
    .split(',')
    .map((s: string) => s.trim())
    .filter(Boolean)
);

export function isMock(module: DataModule): boolean {
  return USE_MOCK || MOCK_MODULES.has(module);
}
