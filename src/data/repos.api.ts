/** Implementasi API asli: delegasi tipis ke modul `src/api/*` (kontrak BE). */
import { accountsApi } from '../api/accounts.api';
import { authApi } from '../api/auth.api';
import { billersApi } from '../api/billers.api';
import { ApiError } from '../api/errors';
import { notificationsApi } from '../api/notifications.api';
import { subscriptionsApi } from '../api/subscriptions.api';
import { transactionsApi } from '../api/transactions.api';
import type { Repos } from './types';

/**
 * Endpoint Fase 2 yang belum dirilis BE: 404 `ROUTE_NOT_FOUND` (route tidak ada), 405, atau 501
 * dipetakan ke `NOT_IMPLEMENTED` supaya UI menampilkan "fitur belum tersedia". Error domain (mis. 404
 * `MANDATE_NOT_FOUND`, 409 `PRICE_HIKE_NOT_ACTIVE`) diteruskan apa adanya.
 */
export function isMissingEndpoint(e: unknown): boolean {
  if (!(e instanceof ApiError)) return false;
  return (e.status === 404 && e.code === 'ROUTE_NOT_FOUND') || e.status === 405 || e.status === 501;
}

async function notImplementedIfMissing<T>(p: Promise<T>, message: string): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (isMissingEndpoint(e)) throw new ApiError(501, 'NOT_IMPLEMENTED', message);
    throw e;
  }
}

export const apiRepos: Repos = {
  auth: {
    login: (body) => authApi.login(body),
    getMe: () => authApi.getMe(),
    logout: (refreshToken) => authApi.logout(refreshToken),
  },
  accounts: {
    list: (status) => accountsApi.getMyAccounts(status),
    getById: (id) => accountsApi.getById(id),
  },
  billers: {
    list: (params) => billersApi.list(params),
    getById: (id) => billersApi.getById(id),
    inquiry: (id, ref) => billersApi.inquiry(id, ref),
  },
  subscriptions: {
    register: (body) => subscriptionsApi.register(body),
    list: (params) => subscriptionsApi.list(params),
    getCalendar: (month) => subscriptionsApi.getCalendar(month),
    getDetail: (id) => subscriptionsApi.getDetail(id),
    updateStatus: (id, status, reason) => subscriptionsApi.updateStatus(id, status, reason),
    acknowledgePriceHike: (id) =>
      notImplementedIfMissing(subscriptionsApi.acknowledgePriceHike(id), 'Fitur "Tetap Lanjutkan" belum didukung backend (BE-06)'),
    createManualReminder: (body) =>
      notImplementedIfMissing(subscriptionsApi.createManualReminder(body), 'Pengingat manual belum didukung backend (BE-13)'),
  },
  notifications: {
    list: (params) => notificationsApi.list(params),
    markRead: (id) => notificationsApi.markRead(id),
    markAllRead: (category) => notificationsApi.markAllRead(category),
    getPreferences: () => notificationsApi.getPreferences(),
    updatePreferences: (body) => notificationsApi.updatePreferences(body),
    getUpcomingPreview: () => notificationsApi.getUpcomingPreview(),
    registerDeviceToken: (body) => notificationsApi.registerDeviceToken(body),
    deactivateDeviceToken: (id, opts) => notificationsApi.deactivateDeviceToken(id, opts),
  },
  transactions: {
    list: (params) => transactionsApi.list(params),
    getReceipt: (id) => transactionsApi.getReceipt(id),
  },
};
