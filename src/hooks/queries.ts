/**
 * Hook data untuk layar (React Query di atas `repos`). Layar memakai hook ini, bukan `repos` langsung,
 * supaya cache, loading/error, dan invalidasi setelah mutasi konsisten di semua layar.
 */
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import type { BillerCategory } from '../api/billers.api';
import type { NotificationCategory, NotificationListParams, UpdatePreferencesRequest } from '../api/notifications.api';
import type { ManualReminderRequest, MandateStatus, RegisterMandateRequest } from '../api/subscriptions.api';
import type { TransactionListParams } from '../api/transactions.api';
import { isMock, repos } from '../data';
import { subscribeMock } from '../mocks/store';

export const qk = {
  accounts: ['accounts'] as const,
  billers: (p?: object) => ['billers', p ?? {}] as const,
  biller: (id: number) => ['biller', id] as const,
  mandates: (p?: object) => ['mandates', p ?? {}] as const,
  mandate: (id: number) => ['mandate', id] as const,
  calendar: (month?: string) => ['calendar', month ?? 'current'] as const,
  notifications: (p?: object) => ['notifications', p ?? {}] as const,
  preferences: ['preferences'] as const,
  upcoming: ['upcoming'] as const,
  transactions: (p?: object) => ['transactions', p ?? {}] as const,
  receipt: (id: number) => ['receipt', id] as const,
};

/** Data yang berubah saat status mandat berubah. */
function invalidateSubscriptionData(qc: QueryClient) {
  for (const key of ['mandates', 'mandate', 'calendar', 'upcoming', 'notifications', 'transactions']) {
    void qc.invalidateQueries({ queryKey: [key] });
  }
}

/** Mode mock: perubahan persona/skenario/reset di menu dev langsung me-refresh semua layar. */
export function useMockQuerySync() {
  const qc = useQueryClient();
  useEffect(() => {
    if (!isMock('subscriptions')) return;
    return subscribeMock(() => void qc.invalidateQueries());
  }, [qc]);
}

// ---------- Rekening & biller ----------
export const useAccounts = () => useQuery({ queryKey: qk.accounts, queryFn: () => repos.accounts.list('ACTIVE') });

export const useBillers = (p?: { category?: BillerCategory; search?: string; status?: 'ACTIVE' | 'MAINTENANCE' }) =>
  useQuery({ queryKey: qk.billers(p), queryFn: () => repos.billers.list({ ...p, limit: 100 }) });

export const useBiller = (id: number) =>
  useQuery({ queryKey: qk.biller(id), queryFn: () => repos.billers.getById(id), enabled: Number.isFinite(id) });

export const useInquiry = () =>
  useMutation({ mutationFn: (v: { billerId: number; customerRefNumber: string }) => repos.billers.inquiry(v.billerId, v.customerRefNumber) });

// ---------- Mandat ----------
export const useMandates = (p?: { status?: MandateStatus; category?: BillerCategory }) =>
  useQuery({ queryKey: qk.mandates(p), queryFn: () => repos.subscriptions.list(p) });

export const useMandateDetail = (id: number) =>
  useQuery({ queryKey: qk.mandate(id), queryFn: () => repos.subscriptions.getDetail(id), enabled: Number.isFinite(id) });

export const useCalendar = (month?: string, opts?: { enabled?: boolean }) =>
  useQuery({ queryKey: qk.calendar(month), queryFn: () => repos.subscriptions.getCalendar(month), enabled: opts?.enabled ?? true });

export function useRegisterMandate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: RegisterMandateRequest) => repos.subscriptions.register(body),
    onSuccess: () => invalidateSubscriptionData(qc),
  });
}

export function useUpdateMandateStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { mandateId: number; status: MandateStatus; reason?: string }) =>
      repos.subscriptions.updateStatus(v.mandateId, v.status, v.reason),
    onSuccess: () => invalidateSubscriptionData(qc),
  });
}

export function useAcknowledgePriceHike() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (mandateId: number) => repos.subscriptions.acknowledgePriceHike(mandateId),
    onSuccess: () => invalidateSubscriptionData(qc),
  });
}

/** be-spec/BE-13.md */
export function useCreateManualReminder() {
  return useMutation({
    mutationFn: (body: ManualReminderRequest) => repos.subscriptions.createManualReminder(body),
  });
}

// ---------- Notifikasi ----------
export const useNotifications = (p?: NotificationListParams) =>
  useQuery({ queryKey: qk.notifications(p), queryFn: () => repos.notifications.list({ limit: 50, ...p }) });

export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => repos.notifications.markRead(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

export function useMarkAllRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (category?: NotificationCategory) => repos.notifications.markAllRead(category),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

export const usePreferences = () => useQuery({ queryKey: qk.preferences, queryFn: () => repos.notifications.getPreferences() });

export function useUpdatePreferences() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdatePreferencesRequest) => repos.notifications.updatePreferences(body),
    onSuccess: (data) => {
      qc.setQueryData(qk.preferences, data);
      void qc.invalidateQueries({ queryKey: ['upcoming'] });
    },
  });
}

export const useUpcomingPreview = () => useQuery({ queryKey: qk.upcoming, queryFn: () => repos.notifications.getUpcomingPreview() });

// ---------- Transaksi ----------
export const useTransactions = (p?: TransactionListParams) =>
  useQuery({ queryKey: qk.transactions(p), queryFn: () => repos.transactions.list({ limit: 50, ...p }) });

export const useReceipt = (id: number) =>
  useQuery({ queryKey: qk.receipt(id), queryFn: () => repos.transactions.getReceipt(id), enabled: Number.isFinite(id) });
