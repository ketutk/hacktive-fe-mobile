import { act, renderHook, waitFor } from '@testing-library/react-native';
import { ApiError } from '../../api/errors';
import type { NotificationListResult } from '../../api/notifications.api';
import type { MandateDetailDTO, MandateDTO } from '../../api/subscriptions.api';
import { repos } from '../../data';
import { makeMandate, makeMandateDetail, makeNotification, makeNotificationList } from '../../test-utils/fixtures';
import { makeQueryClient, makeWrapper } from '../../test-utils/render';
import { qk, useMarkAllRead, useMarkRead, useUpdateMandateStatus, useUpdatePreferences } from '../queries';

const offline = new ApiError(0, 'NETWORK_ERROR', 'offline');

/** Janji yang diselesaikan dari luar, untuk memeriksa cache selagi server belum menjawab. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function mount<T>(hook: () => T) {
  const client = makeQueryClient();
  const { result } = await renderHook(hook, { wrapper: makeWrapper(client) });
  return { client, result };
}

afterEach(() => jest.restoreAllMocks());

describe('useUpdateMandateStatus', () => {
  async function arrange() {
    const server = deferred<MandateDTO>();
    jest.spyOn(repos.subscriptions, 'updateStatus').mockReturnValue(server.promise);
    const { client, result } = await mount(useUpdateMandateStatus);
    const list = [makeMandate({ mandateId: 1 }), makeMandate({ mandateId: 2 })];
    client.setQueryData(qk.mandates(), list);
    client.setQueryData(qk.mandates({ status: 'ACTIVE' }), list);
    client.setQueryData(qk.mandate(2), makeMandateDetail({ mandateId: 2 }));
    const read = () => ({
      all: client.getQueryData<MandateDTO[]>(qk.mandates())!.map((m) => `${m.mandateId}:${m.status}`),
      active: client.getQueryData<MandateDTO[]>(qk.mandates({ status: 'ACTIVE' }))!.map((m) => m.mandateId),
      detail: client.getQueryData<MandateDetailDTO>(qk.mandate(2))!.status,
    });
    return { server, client, result, read };
  }

  it('langsung mengubah daftar dan detail sebelum server menjawab', async () => {
    // Arrange
    const { result, read } = await arrange();

    // Act
    await act(async () => result.current.mutate({ mandateId: 2, status: 'PAUSED' }));

    // Assert
    expect(read()).toEqual({ all: ['1:ACTIVE', '2:PAUSED'], active: [1], detail: 'PAUSED' });
  });

  it('mengembalikan semua cache seperti semula saat server gagal', async () => {
    // Arrange
    const { result, read, server } = await arrange();
    const before = read();
    await act(async () => result.current.mutate({ mandateId: 2, status: 'TERMINATED' }));

    // Act
    await act(async () => server.reject(offline));

    // Assert
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(read()).toEqual(before);
  });

  it('memuat ulang data langganan, kalender, dan notifikasi setelah berhasil', async () => {
    // Arrange
    const { result, server, client } = await arrange();
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    await act(async () => result.current.mutate({ mandateId: 2, status: 'PAUSED' }));

    // Act
    await act(async () => server.resolve(makeMandate({ status: 'PAUSED' })));

    // Assert
    const keys = invalidate.mock.calls.map(([f]) => f?.queryKey?.[0]);
    expect(keys).toEqual(expect.arrayContaining(['mandates', 'mandate', 'calendar', 'upcoming', 'notifications', 'transactions']));
  });
});

describe('useMarkRead', () => {
  const unread = makeNotification({ notificationId: 1 });
  const read = makeNotification({ notificationId: 2, isRead: true, readAt: '2026-12-01T00:00:00.000Z' });

  async function arrange(unreadCount = 1) {
    const server = deferred<ReturnType<typeof makeNotification>>();
    jest.spyOn(repos.notifications, 'markRead').mockReturnValue(server.promise);
    const { client, result } = await mount(useMarkRead);
    client.setQueryData(qk.notifications(), makeNotificationList([unread, read], unreadCount));
    client.setQueryData(qk.notifications({ isRead: false }), makeNotificationList([unread], unreadCount));
    client.setQueryData(qk.notifications({ limit: 1 }), makeNotificationList([read], unreadCount));
    const list = (p?: object) => client.getQueryData<NotificationListResult>(qk.notifications(p))!;
    return { server, result, list };
  }

  it('menandai terbaca dan mengurangi badge di semua daftar', async () => {
    // Arrange
    const { result, list } = await arrange();

    // Act
    await act(async () => result.current.mutate(1));

    // Assert
    expect(list().items.map((n) => n.isRead)).toEqual([true, true]);
    expect(list({ isRead: false })).toMatchObject({ items: [], meta: { total: 0 } });
    expect([list().unreadCount, list({ isRead: false }).unreadCount, list({ limit: 1 }).unreadCount]).toEqual([0, 0, 0]);
  });

  it('tidak mengurangi badge untuk notifikasi yang sudah terbaca', async () => {
    // Arrange
    const { result, list } = await arrange(1);

    // Act
    await act(async () => result.current.mutate(2));

    // Assert
    expect(list().unreadCount).toBe(1);
    expect(list().items[1].readAt).toBe('2026-12-01T00:00:00.000Z');
  });

  it('tidak pernah menampilkan badge negatif', async () => {
    // Arrange: server sudah melaporkan 0 padahal cache masih memuat item belum dibaca
    const { result, list } = await arrange(0);

    // Act
    await act(async () => result.current.mutate(1));

    // Assert
    expect(list().unreadCount).toBe(0);
  });

  it('mengembalikan badge dan status saat server gagal', async () => {
    // Arrange
    const { result, list, server } = await arrange();
    await act(async () => result.current.mutate(1));

    // Act
    await act(async () => server.reject(offline));

    // Assert
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(list().unreadCount).toBe(1);
    expect(list().items[0].isRead).toBe(false);
    expect(list({ isRead: false }).items).toHaveLength(1);
  });
});

describe('useMarkAllRead', () => {
  async function arrange() {
    jest.spyOn(repos.notifications, 'markAllRead').mockReturnValue(new Promise(() => {}));
    const { client, result } = await mount(useMarkAllRead);
    const items = [
      makeNotification({ notificationId: 1, category: 'SUBSCRIPTION' }),
      makeNotification({ notificationId: 2, category: 'TRANSACTION' }),
      makeNotification({ notificationId: 3, category: 'TRANSACTION' }),
    ];
    client.setQueryData(qk.notifications(), makeNotificationList(items, 5));
    // Notifikasi 2 muncul di dua daftar; tidak boleh terhitung ganda.
    client.setQueryData(qk.notifications({ limit: 1 }), makeNotificationList([items[1]], 5));
    return { result, list: () => client.getQueryData<NotificationListResult>(qk.notifications())! };
  }

  it('tanpa kategori membuat semua terbaca dan badge nol', async () => {
    // Arrange
    const { result, list } = await arrange();

    // Act
    await act(async () => result.current.mutate(undefined));

    // Assert
    expect(list().unreadCount).toBe(0);
    expect(list().items.every((n) => n.isRead)).toBe(true);
  });

  it('dengan kategori hanya menandai kategori itu dan tidak menghitung ganda', async () => {
    // Arrange
    const { result, list } = await arrange();

    // Act
    await act(async () => result.current.mutate('TRANSACTION'));

    // Assert
    expect(list().items.map((n) => n.isRead)).toEqual([false, true, true]);
    expect(list().unreadCount).toBe(3);
  });
});

describe('useUpdatePreferences', () => {
  it('langsung memakai nilai dari server tanpa memuat ulang preferensi', async () => {
    // Arrange
    const saved = { prefId: 1, userId: 1, daysBefore: 7, isEnabled: true, alertOnPriceHike: false, updatedAt: '2026-12-02T07:02:00.000Z' };
    jest.spyOn(repos.notifications, 'updatePreferences').mockResolvedValue(saved);
    const { client, result } = await mount(useUpdatePreferences);

    // Act
    await act(async () => void (await result.current.mutateAsync({ daysBefore: 7, isEnabled: true, alertOnPriceHike: false })));

    // Assert
    expect(client.getQueryData(qk.preferences)).toEqual(saved);
  });
});
