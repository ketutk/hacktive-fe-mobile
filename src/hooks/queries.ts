/**
 * Hook data untuk layar (React Query di atas `repos`). Layar memakai hook ini, bukan `repos` langsung,
 * supaya cache, loading/error, dan invalidasi setelah mutasi konsisten di semua layar.
 */
import { useMutation, useQuery, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query';
import { produce, type Draft } from 'immer';
import { useEffect } from 'react';
import type { BillerCategory } from '../api/billers.api';
import type {
  NotificationCategory,
  NotificationDTO,
  NotificationListParams,
  NotificationListResult,
  UpdatePreferencesRequest,
} from '../api/notifications.api';
import type { ManualReminderRequest, MandateDTO, MandateDetailDTO, MandateStatus, RegisterMandateRequest } from '../api/subscriptions.api';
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

// ---------- Optimistic update (Immer) ----------
/** Salinan cache sebelum update optimistik, untuk dikembalikan bila mutasi gagal. */
type Snapshot = Array<[QueryKey, unknown]>;

/**
 * Batalkan refetch yang sedang jalan (supaya tidak menimpa update optimistik), lalu simpan isi cache
 * semua query berawalan `prefix`.
 */
async function snapshotQueries(qc: QueryClient, prefixes: QueryKey[]): Promise<Snapshot> {
  await Promise.all(prefixes.map((queryKey) => qc.cancelQueries({ queryKey })));
  return prefixes.flatMap((queryKey) => qc.getQueriesData({ queryKey }));
}

/** Kembalikan cache persis seperti saat snapshot (dipanggil di `onError`). */
function restoreQueries(qc: QueryClient, snapshot: Snapshot | undefined) {
  snapshot?.forEach(([key, data]) => qc.setQueryData(key, data));
}

/**
 * Terapkan `recipe` Immer ke setiap cache berawalan `prefix` yang sudah berisi data. `recipe` menerima
 * draft + parameter filter query (elemen kedua key, mis. `{ isRead: false }`).
 * Catatan: hasil `produce` dibekukan (auto-freeze), jadi konsumen data query tidak boleh memutasi
 * array/objeknya di tempat (`.sort()` langsung, assignment, dll.) — selalu salin dulu.
 */
function produceQueries<T extends object, P = Record<string, unknown>>(
  qc: QueryClient,
  prefix: QueryKey,
  recipe: (draft: Draft<T>, params: P) => void,
) {
  for (const [key, data] of qc.getQueriesData<T>({ queryKey: prefix })) {
    if (data == null) continue;
    const params = (key[1] ?? {}) as P;
    qc.setQueryData<T>(key, produce(data, (draft) => recipe(draft, params)));
  }
}

/** Semua notifikasi yang ada di cache mana pun (satu notifikasi bisa muncul di beberapa daftar). */
function cachedNotifications(qc: QueryClient): NotificationDTO[] {
  return qc.getQueriesData<NotificationListResult>({ queryKey: ['notifications'] }).flatMap(([, d]) => d?.items ?? []);
}

/**
 * Tandai notifikasi terbaca di semua cache daftar notifikasi.
 * - `unreadCount` dari BE bersifat global (tidak ikut filter), jadi dikurangi `unreadDelta` di SEMUA
 *   cache — termasuk daftar yang tidak memuat notifikasi itu (mis. badge beranda `limit: 1`).
 * - Daftar ber-filter `isRead: false` langsung membuang item yang kini terbaca (+ `meta.total`),
 *   supaya tidak menampilkan item "terbaca" di daftar "belum dibaca". Daftar ber-filter `isRead: true`
 *   tidak ditambah item (urutan/paginasi tidak diketahui klien) — refetch saat settle yang melengkapi.
 */
function markNotificationsRead(qc: QueryClient, isTarget: (n: NotificationDTO) => boolean, unreadDelta: number) {
  const readAt = new Date().toISOString();
  produceQueries<NotificationListResult, NotificationListParams>(qc, ['notifications'], (draft, params) => {
    draft.unreadCount = Math.max(0, draft.unreadCount - unreadDelta);
    if (params.isRead === false) {
      const before = draft.items.length;
      draft.items = draft.items.filter((n) => !(isTarget(n as NotificationDTO) && !n.isRead));
      const removed = before - draft.items.length;
      if (draft.meta && removed > 0) draft.meta.total = Math.max(0, draft.meta.total - removed);
      return;
    }
    for (const n of draft.items) {
      if (n.isRead || !isTarget(n as NotificationDTO)) continue;
      n.isRead = true;
      n.readAt = n.readAt ?? readAt;
    }
  });
}

/** Satu key untuk semua mutasi "tandai terbaca", agar invalidasi hanya dilakukan oleh mutasi terakhir. */
const MARK_READ_KEY = ['notifications', 'mark-read'] as const;

/**
 * Refetch notifikasi setelah mutasi selesai — hanya bila tidak ada mutasi "tandai terbaca" lain yang
 * masih jalan; kalau tidak, refetch bisa menimpa update optimistik mutasi yang belum selesai.
 */
function settleNotifications(qc: QueryClient) {
  // Dipanggil dari `onSuccess`: saat itu mutasi ini masih terhitung `isMutating`, jadi batasnya `<= 1`.
  if (qc.isMutating({ mutationKey: MARK_READ_KEY }) <= 1) void qc.invalidateQueries({ queryKey: ['notifications'] });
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

/**
 * Optimistik: status mandat langsung berubah di daftar (`qk.mandates`) dan detail (`qk.mandate(id)`).
 * Daftar ber-filter `status` membuang mandat yang statusnya tidak lagi cocok; daftar yang seharusnya
 * kini memuatnya tidak ditambah — kalender, upcoming, dll. juga baru menyusul saat invalidasi di `onSuccess`.
 *
 * Gagal → cache dikembalikan TANPA refetch (sama seperti sebelum optimistik): data snapshot sudah benar,
 * dan saat offline refetch hanya akan ikut gagal (menambah toast/permintaan yang sia-sia).
 */
export function useUpdateMandateStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { mandateId: number; status: MandateStatus; reason?: string }) =>
      repos.subscriptions.updateStatus(v.mandateId, v.status, v.reason),
    onMutate: async ({ mandateId, status }) => {
      const snapshot = await snapshotQueries(qc, [['mandates'], qk.mandate(mandateId)]);
      produceQueries<MandateDTO[], { status?: MandateStatus }>(qc, ['mandates'], (draft, params) => {
        const i = draft.findIndex((m) => m.mandateId === mandateId);
        if (i < 0) return;
        if (params.status && params.status !== status) draft.splice(i, 1);
        else draft[i].status = status;
      });
      const detail = qc.getQueryData<MandateDetailDTO>(qk.mandate(mandateId));
      if (detail) {
        qc.setQueryData<MandateDetailDTO>(
          qk.mandate(mandateId),
          produce(detail, (d) => {
            d.status = status;
          }),
        );
      }
      return { snapshot };
    },
    onError: (_err, _v, ctx) => restoreQueries(qc, ctx?.snapshot),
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

/** Optimistik: titik "belum dibaca" & badge langsung hilang; gagal → cache dikembalikan (tanpa refetch); berhasil → refetch. */
export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: MARK_READ_KEY,
    mutationFn: (id: number) => repos.notifications.markRead(id),
    onMutate: async (id) => {
      const snapshot = await snapshotQueries(qc, [['notifications']]);
      // `unreadCount` hanya dikurangi bila notifikasi ini memang tercatat belum dibaca di cache.
      const wasUnread = cachedNotifications(qc).some((n) => n.notificationId === id && !n.isRead);
      markNotificationsRead(qc, (n) => n.notificationId === id, wasUnread ? 1 : 0);
      return { snapshot };
    },
    onError: (_err, _id, ctx) => restoreQueries(qc, ctx?.snapshot),
    onSuccess: () => settleNotifications(qc),
  });
}

/**
 * Optimistik: semua notifikasi (atau satu kategori) langsung terbaca. Tanpa kategori `unreadCount` = 0;
 * dengan kategori dikurangi jumlah notifikasi unik kategori itu yang belum dibaca di cache (perkiraan —
 * cache bisa tidak memuat semua halaman; angka pastinya datang dari refetch di `onSuccess`).
 */
export function useMarkAllRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: MARK_READ_KEY,
    mutationFn: (category?: NotificationCategory) => repos.notifications.markAllRead(category),
    onMutate: async (category) => {
      const snapshot = await snapshotQueries(qc, [['notifications']]);
      const isTarget = (n: NotificationDTO) => !category || n.category === category;
      const unreadIds = new Set(cachedNotifications(qc).filter((n) => !n.isRead && isTarget(n)).map((n) => n.notificationId));
      markNotificationsRead(qc, isTarget, category ? unreadIds.size : Number.MAX_SAFE_INTEGER);
      return { snapshot };
    },
    onError: (_err, _category, ctx) => restoreQueries(qc, ctx?.snapshot),
    onSuccess: () => settleNotifications(qc),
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
