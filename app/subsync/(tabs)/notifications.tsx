import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import type { NotificationDTO } from '../../../src/api/notifications.api';
import { NOTIF_FILTERS, matchesNotifFilter, notifKind, notifText, notifTime, type NotifFilter } from '../../../src/features/subsync/history';
import { useMandates, useMarkAllRead, useMarkRead, useNotifications } from '../../../src/hooks/queries';
import { useScreenRefresh } from '../../../src/hooks/useScreenRefresh';
import { FilterChips } from '../../../src/ui/molecules';
import { AppBar, type NotificationEntry, NotificationList, PauseMandateDialog, type PauseTarget, useToast } from '../../../src/ui/organisms';
import { ScreenTemplate } from '../../../src/ui/templates';
import { getNow } from '../../../src/utils/clock';
import { nextDueDate } from '../../../src/utils/date';
import { errorMessage } from '../../../src/utils/errors';

/**
 * M-11 Notifikasi (inbox) · Figma 3-1649, gagal 17-17368, kosong 16-10260 (M11-1…M11-4).
 * Container: memegang query/mutasi + navigasi, lalu memetakan DTO menjadi `NotificationEntry`
 * untuk organism NotificationList (presentasi murni).
 */
export default function NotificationsScreen() {
  const router = useRouter();
  const toast = useToast();
  const [filter, setFilter] = useState<NotifFilter>('ALL');
  const list = useNotifications();
  const mandates = useMandates();
  const markRead = useMarkRead();
  const markAll = useMarkAllRead();
  const [pause, setPause] = useState<PauseTarget | null>(null);
  const refreshControl = useScreenRefresh([list, mandates]);
  const unread = list.data?.unreadCount ?? 0;

  const entries = useMemo<NotificationEntry[]>(() => {
    const now = getNow();
    const mandateOf = (n: NotificationDTO) => (n.referenceType === 'MANDATE' ? (mandates.data ?? []).find((m) => String(m.mandateId) === n.referenceId) : undefined);
    const pauseOf = (n: NotificationDTO): PauseTarget | null => {
      const m = mandateOf(n);
      if (!m || m.status !== 'ACTIVE') return null;
      return { mandateId: m.mandateId, name: m.billerName, amount: m.priceHike?.detected ? m.priceHike.currentAmount : m.lastDetectedAmount, nextDue: nextDueDate(m.billingCycleDay, now) };
    };
    const read = (n: NotificationDTO) => {
      if (!n.isRead) markRead.mutate(n.notificationId);
    };
    const go = (n: NotificationDTO, pathname: '/subsync/[mandateId]' | '/subsync/receipt/[txId]') => {
      read(n);
      if (!n.referenceId) return;
      if (pathname === '/subsync/[mandateId]') router.push({ pathname, params: { mandateId: n.referenceId } });
      else router.push({ pathname, params: { txId: n.referenceId } });
    };

    return (list.data?.items ?? [])
      .filter((n) => matchesNotifFilter(n, filter))
      .map((n) => {
        const kind = notifKind(n.eventType);
        const text = notifText(n, mandateOf(n));
        const p = pauseOf(n);
        return {
          id: n.notificationId,
          tone: text.lowFunds ? 'lowFunds' : kind,
          title: text.title,
          body: text.body,
          time: notifTime(n.createdAt, now),
          unread: !n.isRead,
          onPress: () => (n.referenceType === 'TRANSACTION' ? go(n, '/subsync/receipt/[txId]') : n.referenceType === 'MANDATE' ? go(n, '/subsync/[mandateId]') : read(n)),
          onDetail: kind === 'priceHike' ? () => go(n, '/subsync/[mandateId]') : undefined,
          onPause:
            kind === 'priceHike' && p
              ? () => {
                  read(n);
                  setPause(p);
                }
              : undefined,
          onReceipt: kind === 'success' || kind === 'failed' ? () => go(n, '/subsync/receipt/[txId]') : undefined,
        };
      });
    // markRead/router stabil antar-render; daftar dihitung ulang saat data atau filter berubah.
  }, [list.data, mandates.data, filter]);

  async function onMarkAll() {
    try {
      await markAll.mutateAsync(undefined);
      toast.show('Semua notifikasi ditandai dibaca.');
    } catch (e) {
      toast.show(errorMessage(e), 'error');
    }
  }

  return (
    <ScreenTemplate
      mode="static"
      edges={['top']}
      header={<AppBar title="Notifikasi" back={() => router.dismissTo('/home')} actions={unread > 0 ? [{ icon: 'check', label: 'Tandai semua dibaca', onPress: () => void onMarkAll() }] : undefined} />}
      subHeader={<FilterChips options={NOTIF_FILTERS} value={filter} onChange={setFilter} />}
    >
      <NotificationList
        entries={entries}
        query={list}
        errorTitle="Notifikasi belum bisa dimuat"
        empty={{ icon: 'bell', title: 'Tidak ada notifikasi', message: filter === 'ALL' ? 'Pengingat, peringatan, dan struk debet akan muncul di sini.' : 'Belum ada notifikasi di kategori ini.' }}
        refreshControl={refreshControl}
      />
      <PauseMandateDialog target={pause} onClose={() => setPause(null)} />
    </ScreenTemplate>
  );
}
