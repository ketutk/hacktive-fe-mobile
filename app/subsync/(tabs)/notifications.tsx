import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NotificationDTO } from '../../../src/api/notifications.api';
import { CancelMandateSheet, type CancelTarget } from '../../../src/features/subsync/CancelMandateSheet';
import { PauseMandateDialog, type PauseTarget } from '../../../src/features/subsync/PauseMandateDialog';
import { NOTIF_FILTERS, matchesNotifFilter, notifKind, notifTime, type NotifFilter, type NotifKind } from '../../../src/features/subsync/history';
import { useMandates, useMarkAllRead, useMarkRead, useNotifications } from '../../../src/hooks/queries';
import { useScreenRefresh } from '../../../src/hooks/useScreenRefresh';
import { SCREEN_PADDING, palette, radius, statusTones } from '../../../src/theme';
import { AppBar, Button, Card, EmptyState, ErrorBanner, FilterChips, Icon, Skeleton, Text, useToast, type IconName } from '../../../src/ui';
import { getNow } from '../../../src/utils/clock';
import { nextDueDate } from '../../../src/utils/date';
import { errorMessage } from '../../../src/utils/errors';

const KIND: Record<NotifKind, { icon: IconName; bg: string; fg: string }> = {
  reminder: { icon: 'bell', bg: palette.infoBg, fg: palette.info },
  priceHike: { icon: 'trendUp', bg: palette.warningBg, fg: palette.warning },
  success: { icon: 'checkCircle', bg: palette.successBg, fg: palette.success },
  inactivity: { icon: 'moon', bg: '#F1ECFB', fg: '#5B3FA0' },
  failed: { icon: 'alertCircle', bg: palette.dangerBg, fg: palette.danger },
  other: { icon: 'bell', bg: palette.gray50, fg: palette.gray600 },
};

/** M-11 Notifikasi (inbox) · Figma 3-1649, gagal 17-17368, kosong 16-10260 (M11-1…M11-4). */
export default function NotificationsScreen() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<NotifFilter>('ALL');
  const list = useNotifications();
  const mandates = useMandates();
  const markRead = useMarkRead();
  const markAll = useMarkAllRead();
  const [pause, setPause] = useState<PauseTarget | null>(null);
  const [cancel, setCancel] = useState<CancelTarget | null>(null);
  const refreshControl = useScreenRefresh([list, mandates]);

  const now = getNow();
  const items = useMemo(() => (list.data?.items ?? []).filter((n) => matchesNotifFilter(n, filter)), [list.data, filter]);
  const unread = list.data?.unreadCount ?? 0;

  const mandateOf = (n: NotificationDTO) => (n.referenceType === 'MANDATE' ? (mandates.data ?? []).find((m) => String(m.mandateId) === n.referenceId) : undefined);
  const pauseOf = (n: NotificationDTO): PauseTarget | null => {
    const m = mandateOf(n);
    if (!m || m.status !== 'ACTIVE') return null;
    return { mandateId: m.mandateId, name: m.billerName, amount: m.priceHike?.detected ? m.priceHike.currentAmount : m.lastDetectedAmount, nextDue: nextDueDate(m.billingCycleDay, now) };
  };
  const cancelOf = (n: NotificationDTO): CancelTarget | null => {
    const m = mandateOf(n);
    if (!m || m.status === 'TERMINATED') return null;
    return {
      mandateId: m.mandateId,
      name: m.billerName,
      brand: m.billerName.split(' ')[0],
      amount: m.priceHike?.detected ? m.priceHike.currentAmount : m.lastDetectedAmount,
      nextDue: nextDueDate(m.billingCycleDay, now),
    };
  };

  const read = (n: NotificationDTO) => {
    if (!n.isRead) markRead.mutate(n.notificationId);
  };
  const openMandate = (n: NotificationDTO) => {
    read(n);
    if (n.referenceId) router.push({ pathname: '/subsync/[mandateId]', params: { mandateId: n.referenceId } });
  };
  const openReceipt = (n: NotificationDTO) => {
    read(n);
    if (n.referenceId) router.push({ pathname: '/subsync/receipt/[txId]', params: { txId: n.referenceId } });
  };
  const open = (n: NotificationDTO) => (n.referenceType === 'TRANSACTION' ? openReceipt(n) : n.referenceType === 'MANDATE' ? openMandate(n) : read(n));

  async function onMarkAll() {
    try {
      await markAll.mutateAsync(undefined);
      toast.show('Semua notifikasi ditandai dibaca.');
    } catch (e) {
      toast.show(errorMessage(e), 'error');
    }
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppBar title="Notifikasi" back={() => router.replace('/home')} actions={unread > 0 ? [{ icon: 'check', label: 'Tandai semua dibaca', onPress: () => void onMarkAll() }] : undefined} />
      <FilterChips options={NOTIF_FILTERS} value={filter} onChange={setFilter} />
      <ScrollView refreshControl={refreshControl} contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING, paddingTop: 16, paddingBottom: 24 }}>
        {list.isError ? (
          <ErrorBanner title="Notifikasi belum bisa dimuat" error={list.error} onRetry={() => void list.refetch()} />
        ) : list.isLoading ? (
          <Card style={{ padding: 16, gap: 18 }}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
                <Skeleton width={40} height={40} rounded={20} />
                <View style={{ flex: 1, gap: 8 }}>
                  <Skeleton width="50%" height={16} />
                  <Skeleton height={12} />
                  <Skeleton width="70%" height={12} />
                </View>
              </View>
            ))}
          </Card>
        ) : items.length === 0 ? (
          <EmptyState icon="bell" title="Tidak ada notifikasi" message={filter === 'ALL' ? 'Pengingat, peringatan, dan struk debet akan muncul di sini.' : 'Belum ada notifikasi di kategori ini.'} />
        ) : (
          <Card elevated style={{ paddingHorizontal: 16 }}>
            {items.map((n, i) => {
              const kind = notifKind(n.eventType);
              const k = KIND[kind];
              const p = pauseOf(n);
              return (
                <View key={n.notificationId} style={[styles.item, i < items.length - 1 && styles.divider]}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`${n.title}. ${n.isRead ? '' : 'Belum dibaca'}`} onPress={() => open(n)} style={styles.main}>
                    <View style={[styles.iconWrap, { backgroundColor: k.bg }]}>
                      <Icon name={k.icon} size={20} color={k.fg} />
                    </View>
                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={styles.head}>
                        <Text variant="title" style={{ flex: 1 }} numberOfLines={2}>
                          {n.title}
                        </Text>
                        <Text variant="caption" color={palette.gray600}>
                          {notifTime(n.createdAt, now)}
                        </Text>
                        {!n.isRead ? <View style={styles.dot} accessibilityLabel="Belum dibaca" /> : null}
                      </View>
                      <Text variant="bodySm" color={palette.gray800}>
                        {n.body}
                      </Text>
                    </View>
                  </Pressable>
                  {kind === 'priceHike' ? (
                    <View style={styles.actions}>
                      <Button label="Lihat rincian" size="S" variant="dark" fullWidth={false} onPress={() => openMandate(n)} />
                      {p ? <Button label="Jeda" size="S" variant="outline" fullWidth={false} onPress={() => { read(n); setPause(p); }} /> : null}
                    </View>
                  ) : null}
                  {kind === 'inactivity' ? (
                    <View style={styles.actions}>
                      {p ? <Button label="Jeda" size="S" variant="dark" fullWidth={false} onPress={() => { read(n); setPause(p); }} /> : null}
                      {cancelOf(n) ? <Button label="Batalkan" size="S" variant="outline" fullWidth={false} onPress={() => { read(n); setCancel(cancelOf(n)); }} /> : null}
                    </View>
                  ) : null}
                  {kind === 'success' || kind === 'failed' ? (
                    <Pressable accessibilityRole="link" onPress={() => openReceipt(n)} hitSlop={{ top: 14, bottom: 14, left: 8, right: 8 }} style={styles.actions}>
                      <Text variant="label" color={statusTones.warning.fg}>
                        Lihat struk
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </Card>
        )}
      </ScrollView>
      <PauseMandateDialog target={pause} onClose={() => setPause(null)} />
      <CancelMandateSheet target={cancel} onClose={() => setCancel(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.gray25 },
  item: { paddingVertical: 14, gap: 4 },
  main: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  divider: { borderBottomWidth: 1, borderBottomColor: palette.gray200 },
  iconWrap: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: palette.orange400, marginTop: 6 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 6, marginLeft: 52 },
});
