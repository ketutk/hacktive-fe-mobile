/**
 * I-12: jembatan push notification ↔ app.
 *  - Setelah login (bukan terkunci, onboarding biometrik selesai): minta izin dan daftarkan token.
 *  - Notifikasi diketuk (app terbuka, di latar, atau dibuka dari mati): buka layar tujuan.
 *    Bila app terkunci, tujuan disimpan dan dibuka setelah buka kunci; dibuang bila sesi berakhir.
 *  - Notifikasi masuk saat app terbuka: muat ulang inbox & badge.
 */
import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useRouter, useSegments, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useAuthStore } from '../../stores/auth.store';
import { repos } from '../../data';
import { configurePush, registerPushToken } from '../../services/push.service';
import { hrefForPush, parsePushData } from './pushRouting';

export function PushBridge() {
  if (Platform.OS === 'web') return null;
  return <PushBridgeNative />;
}

/** Ketukan yang menunggu sampai app siap (terbuka kuncinya dan sudah di luar layar login). */
interface PendingTap {
  href: Href;
  notificationId?: number;
}

function PushBridgeNative() {
  const { user, isLoading, isLocked, needsBiometricOnboarding } = useAuthStore(
    useShallow((s) => ({ user: s.user, isLoading: s.isLoading, isLocked: s.isLocked, needsBiometricOnboarding: s.needsBiometricOnboarding }))
  );
  const router = useRouter();
  const segments = useSegments() as string[];
  const qc = useQueryClient();
  const registeredFor = useRef<number | null>(null);
  const handled = useRef<string | null>(null);
  const [pending, setPending] = useState<PendingTap | null>(null);
  const ready = !!user && !isLocked;
  // Sesi benar-benar tidak ada (logout, "Masuk dengan email", sesi berakhir, atau belum pernah login).
  // Beda dengan terkunci: `lock()` juga mengosongkan `user`, tetapi sesinya masih milik nasabah yang sama.
  const signedOut = !isLoading && !user && !isLocked;

  useEffect(() => {
    void configurePush();
  }, []);

  // Daftar token sekali per nasabah per sesi. Ditunda sampai sheet onboarding biometrik selesai
  // supaya dialog izin sistem tidak menumpuk di atasnya. Kunci app tidak memicu pendaftaran ulang.
  // Hanya menandai selesai bila benar-benar `registered` agar izin yang baru diaktifkan di Pengaturan
  // Android atau gangguan jaringan sementara langsung dicoba ulang saat kembali ke foreground.
  const registering = useRef(false);
  useEffect(() => {
    if (!ready || needsBiometricOnboarding || !user) return;
    const userId = user.userId;

    const tryRegister = () => {
      if (registeredFor.current === userId || registering.current) return;
      registering.current = true;
      void registerPushToken()
        .then((r) => {
          if (__DEV__) console.log('[push] registrasi:', r);
          if (r === 'registered') registeredFor.current = userId;
        })
        .finally(() => {
          registering.current = false;
        });
    };

    tryRegister();

    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') tryRegister();
    });
    const tokenSub = Notifications.addPushTokenListener(() => {
      registeredFor.current = null;
      tryRegister();
    });
    return () => {
      appSub.remove();
      tokenSub.remove();
    };
  }, [ready, needsBiometricOnboarding, user]);

  // Tujuan yang tertunda hanya untuk nasabah yang sesinya sedang terkunci. Begitu sesi hilang, nasabah
  // berikutnya di HP ini tidak boleh dibawa ke struk milik orang lain.
  useEffect(() => {
    if (!signedOut) return;
    registeredFor.current = null;
    setPending(null);
  }, [signedOut]);

  // Ketukan notifikasi, termasuk yang membuka app dari keadaan mati.
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const key = `${response.notification.request.identifier}:${response.notification.date}`;
    if (handled.current === key) return;
    handled.current = key;
    const data = parsePushData(response.notification.request.content.data);
    setPending({ href: hrefForPush(data), notificationId: data.notificationId });
  }, [response]);

  // Buka tujuan setelah penjaga rute memindahkan layar login → beranda, lalu tandai dibaca. Tidak ada
  // panggilan BE sebelum kunci dibuka.
  const inAuth = segments[0] === '(auth)' || segments.length === 0;
  useEffect(() => {
    if (!pending || !ready || inAuth) return;
    setPending(null);
    router.push(pending.href);
    if (pending.notificationId) {
      void repos.notifications
        .markRead(pending.notificationId)
        .then(() => qc.invalidateQueries({ queryKey: ['notifications'] }))
        .catch(() => {});
    }
  }, [pending, ready, inAuth, router, qc]);

  // Notifikasi tiba saat app di depan: inbox dan badge langsung ikut.
  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener(() => {
      void qc.invalidateQueries({ queryKey: ['notifications'] });
    });
    return () => sub.remove();
  }, [qc]);

  return null;
}
