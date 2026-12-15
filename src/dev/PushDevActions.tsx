/**
 * Aksi menu dev untuk simulasi push (M13-1). Konten diambil dari data mock aktif lewat `repos`,
 * lalu ditampilkan sebagai kartu lock-screen (`PushProvider`). Hanya aktif di mode mock.
 */
import { useEffect } from 'react';
import { repos } from '../data';
import { scheduleLocalPush } from '../services/push.service';
import { DEV_MENU_ENABLED, useDevMenu } from './DevMenu';
import { usePush, useToast } from '../ui';
import { getNow } from '../utils/clock';
import { nextDueDate } from '../utils/date';
import { errorMessage } from '../utils/errors';
import { formatPercent, formatRp } from '../utils/money';

export function PushDevActions() {
  const { registerAction } = useDevMenu();
  const push = usePush();
  const toast = useToast();

  useEffect(() => {
    if (!DEV_MENU_ENABLED) return;
    const guard = (fn: () => Promise<void>) => () =>
      void fn().catch((e) => toast.show(errorMessage(e, 'Login dulu untuk simulasi push.'), 'error'));

    const offs = [
      registerAction({
        key: 'push-reminder',
        label: 'Push: pengingat debet',
        onPress: guard(async () => {
          const list = await repos.subscriptions.list({ status: 'ACTIVE' });
          if (list.length === 0) return void toast.show('Belum ada langganan aktif.', 'info');
          const now = getNow();
          const dueOf = (d: number) => nextDueDate(d, now);
          const m = [...list].sort((x, y) => dueOf(x.billingCycleDay).localeCompare(dueOf(y.billingCycleDay)))[0]!;
          const prefs = await repos.notifications.getPreferences().catch(() => null);
          const days = prefs?.isEnabled === false ? 3 : (prefs?.daysBefore ?? 3);
          push.show({
            title: `Pengingat H-${days}: ${m.billerName}`,
            body: `${m.billerName} (${formatRp(m.priceHike?.detected ? m.priceHike.currentAmount : m.lastDetectedAmount)}) akan didebet tanggal ${m.billingCycleDay}. Pastikan saldo kamu mencukupi.`,
            href: { pathname: '/subsync/[mandateId]', params: { mandateId: String(m.mandateId) } },
          });
        }),
      }),
      registerAction({
        key: 'push-debit',
        label: 'Push: debet berhasil',
        onPress: guard(async () => {
          const t = (await repos.transactions.list({ status: 'SUCCESS', limit: 1 })).items[0];
          if (!t) return void toast.show('Belum ada transaksi berhasil. Aktifkan skenario "Riwayat 6 bulan".', 'info');
          push.show({
            title: `Debet berhasil: ${t.billerName ?? 'Langganan'}`,
            body: `${formatRp(t.totalDebited)} berhasil didebet dari rekening kamu. Ketuk untuk melihat struk.`,
            href: { pathname: '/subsync/receipt/[txId]', params: { txId: String(t.transactionId) } },
          });
        }),
      }),
      registerAction({
        key: 'push-hike',
        label: 'Push: tarif naik',
        onPress: guard(async () => {
          const m = (await repos.subscriptions.list()).find((x) => x.priceHike?.detected);
          if (!m?.priceHike) return void toast.show('Aktifkan skenario "Tarif naik" dulu.', 'info');
          push.show({
            title: `Tarif naik: ${m.billerName}`,
            body: `Tarif ${m.billerName} naik ${formatPercent(m.priceHike.increasePercent)} (${formatRp(m.priceHike.previousAmount)} → ${formatRp(m.priceHike.currentAmount)}). Cek sebelum tanggal ${m.billingCycleDay}.`,
            href: { pathname: '/subsync/[mandateId]', params: { mandateId: String(m.mandateId) } },
          });
        }),
      }),
      registerAction({
        key: 'push-os',
        label: 'Notifikasi HP dari inbox (5 dtk)',
        onPress: guard(async () => {
          // Notifikasi inbox terbaru yang belum dibaca, dikirim dengan `data` persis seperti push BE.
          const n = (await repos.notifications.list({ isRead: false, limit: 20 })).items.find(
            (x) => x.referenceType === 'TRANSACTION' || x.referenceType === 'MANDATE'
          );
          if (!n) return void toast.show('Tidak ada notifikasi belum dibaca yang punya tujuan.', 'info');
          const ok = await scheduleLocalPush(
            {
              title: n.title,
              body: n.body,
              data: { notificationId: n.notificationId, category: n.category, eventType: n.eventType, referenceType: n.referenceType, referenceId: n.referenceId, metadata: n.metadata },
            },
            5,
            n.category === 'TRANSACTION' ? 'subsync-transactions' : n.category === 'SUBSCRIPTION' ? 'subsync-alerts' : 'default'
          );
          toast.show(ok ? 'Notifikasi muncul 5 detik lagi. Tekan Home untuk mencobanya dari luar app.' : 'Izin notifikasi belum diberikan.', ok ? 'success' : 'error');
        }),
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [registerAction, push, toast]);

  return null;
}
