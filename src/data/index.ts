/**
 * Pintu tunggal akses data. Layar HANYA boleh memakai `repos.*`, jangan memanggil `src/api/*` langsung,
 * supaya integrasi cukup mematikan mock per modul (lihat config.ts).
 */
import { mockRepos } from '../mocks/repos.mock';
import { isMock } from './config';
import { apiRepos } from './repos.api';
import type { Repos } from './types';

export const repos: Repos = {
  auth: isMock('auth') ? mockRepos.auth : apiRepos.auth,
  accounts: isMock('accounts') ? mockRepos.accounts : apiRepos.accounts,
  billers: isMock('billers') ? mockRepos.billers : apiRepos.billers,
  subscriptions: isMock('subscriptions') ? mockRepos.subscriptions : apiRepos.subscriptions,
  notifications: isMock('notifications') ? mockRepos.notifications : apiRepos.notifications,
  transactions: isMock('transactions') ? mockRepos.transactions : apiRepos.transactions,
};

export { USE_MOCK, isMock } from './config';
export type * from './types';
