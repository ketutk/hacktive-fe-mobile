/** Implementasi API asli: delegasi tipis ke modul `src/api/*` (kontrak BE). */
import { accountsApi } from '../api/accounts.api';
import { authApi } from '../api/auth.api';
import { billersApi } from '../api/billers.api';
import { ApiError } from '../api/errors';
import { notificationsApi } from '../api/notifications.api';
import { subscriptionsApi } from '../api/subscriptions.api';
import { transactionsApi } from '../api/transactions.api';
import type { Repos } from './types';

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
    // TODO(BE-06): endpoint belum ada di BE.
    acknowledgePriceHike: () => {
      throw new ApiError(501, 'NOT_IMPLEMENTED', 'Fitur "Tetap Lanjutkan" belum didukung backend (BE-06)');
    },
  },
  notifications: {
    list: (params) => notificationsApi.list(params),
    markRead: (id) => notificationsApi.markRead(id),
    markAllRead: (category) => notificationsApi.markAllRead(category),
    getPreferences: () => notificationsApi.getPreferences(),
    updatePreferences: (body) => notificationsApi.updatePreferences(body),
    getUpcomingPreview: () => notificationsApi.getUpcomingPreview(),
  },
  transactions: {
    list: (params) => transactionsApi.list(params),
    getReceipt: (id) => transactionsApi.getReceipt(id),
  },
};
