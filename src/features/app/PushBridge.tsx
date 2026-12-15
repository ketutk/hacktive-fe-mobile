/**
 * I-12: jembatan push notification ↔ app.
 *  - Setelah login (bukan terkunci, onboarding biometrik selesai): minta izin dan daftarkan token.
 *  - Notifikasi diketuk (app terbuka, di latar, atau dibuka dari mati): buka layar tujuan.
 *    Bila app terkunci, tujuan disimpan dan dibuka setelah buka kunci.
 *  - Notifikasi masuk saat app terbuka: muat ulang inbox & badge.
 */
import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { repos } from '../../data';
import { configurePush, registerPushToken } from '../../services/push.service';
import { hrefForPush, parsePushData } from './pushRouting';

export function PushBridge() {
  if (Platform.OS === 'web') return null;
  return <PushBridgeNative />;
}

function PushBridgeNative() {
  const { user, isLocked, needsBiometricOnboarding } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const registeredFor = useRef<number | null>(null);
  const handled = useRef<string | null>(null);
  const [pending, setPending] = useState<Href | null>(null);
  const ready = !!user && !isLocked;

  useEffect(() => {
    void configurePush();
  }, []);

  // Daftar token sekali per nasabah per sesi app. Ditunda sampai sheet onboarding biometrik selesai
  // supaya dialog izin sistem tidak menumpuk di atasnya.
  useEffect(() => {
    if (!ready || needsBiometricOnboarding || !user) return;
    if (registeredFor.current === user.userId) return;
    registeredFor.current = user.userId;
    void registerPushToken().then((r) => {
      if (__DEV__) console.log('[push] registrasi:', r);
    });
  }, [ready, needsBiometricOnboarding, user]);

  // Keluar (logout / sesi dibersihkan): lupakan registrasi dan tujuan yang tertunda, supaya nasabah
  // berikutnya di HP ini tidak dibawa ke struk milik orang lain. Hanya saat transisi masuk → keluar,
  // bukan saat bootstrap (user masih null ketika app dibuka dari ketukan notifikasi).
  const hadUser = useRef(false);
  useEffect(() => {
    if (user) {
      hadUser.current = true;
    } else if (hadUser.current) {
      hadUser.current = false;
      registeredFor.current = null;
      setPending(null);
    }
  }, [user]);

  // Ketukan notifikasi, termasuk yang membuka app dari keadaan mati.
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const key = `${response.notification.request.identifier}:${response.notification.date}`;
    if (handled.current === key) return;
    handled.current = key;
    const data = parsePushData(response.notification.request.content.data);
    setPending(hrefForPush(data));
    if (data.notificationId) {
      void repos.notifications
        .markRead(data.notificationId)
        .then(() => qc.invalidateQueries({ queryKey: ['notifications'] }))
        .catch(() => {});
    }
  }, [response, qc]);

  useEffect(() => {
    if (!pending || !ready) return;
    // Beri waktu penjaga rute memindahkan layar login → home lebih dulu.
    const t = setTimeout(() => {
      router.push(pending);
      setPending(null);
    }, 300);
    return () => clearTimeout(t);
  }, [pending, ready, router]);

  // Notifikasi tiba saat app di depan: inbox dan badge langsung ikut.
  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener(() => {
      void qc.invalidateQueries({ queryKey: ['notifications'] });
    });
    return () => sub.remove();
  }, [qc]);

  return null;
}
