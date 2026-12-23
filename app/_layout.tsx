import { QueryClientProvider } from '@tanstack/react-query';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useShallow } from 'zustand/react/shallow';
import { useAuthStore } from '../src/stores/auth.store';
import { queryClient } from '../src/api/queryClient';
import { PushBridge } from '../src/features/app/PushBridge';
import { PushProvider, SessionExpiredSheet, ToastProvider } from '../src/ui/organisms';
import { DevMenuProvider } from '../src/dev/DevMenu';
import { PushDevActions } from '../src/dev/PushDevActions';
import { useMockQuerySync } from '../src/hooks/queries';
import { useAppStateFocus } from '../src/hooks/useScreenRefresh';
import { biometricGate } from '../src/services/biometric-gate';
import { palette, useAppFonts } from '../src/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

/**
 * Rute yang boleh dibuka tanpa sesi aktif (belum login atau aplikasi terkunci). Hanya layar tanpa data akun:
 * Pusat Bantuan berisi FAQ dan kontak publik; Cabang & ATM berisi lokasi publik.
 */
const PUBLIC_ROUTES: readonly string[] = ['help', 'branches'];

/**
 * Penjaga rute: belum login / terkunci → (auth)/login (M-01); sudah login → keluar dari (auth).
 * `Stack.Protected` menghapus layar akun dari riwayat begitu sesi berakhir, jadi Back atau geser dari tepi di layar
 * Login tidak bisa membukanya lagi. Pengalihan di `useEffect` saja tidak cukup: ia hanya mengganti layar teratas.
 * Rute baru yang berisi data akun wajib didaftarkan di dalam `Stack.Protected`.
 */
function AuthNavigationGuard() {
  const { user, isLoading, isLocked } = useAuthStore(
    useShallow((s) => ({ user: s.user, isLoading: s.isLoading, isLocked: s.isLocked }))
  );
  useMockQuerySync();
  useAppStateFocus();
  const segments = useSegments() as string[];
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    const [first] = segments;
    const inAuth = first === '(auth)';
    const isPublic = first !== undefined && PUBLIC_ROUTES.includes(first);

    if (!user || isLocked) {
      if (!inAuth && !isPublic) router.replace('/(auth)/login');
      return;
    }
    if (inAuth || !first) router.replace('/home');
  }, [isLoading, isLocked, user, segments, router]);

  // Selama sesi masih dipulihkan, tautan ke layar akun (mis. dari notifikasi) dipertahankan.
  const accountOpen = isLoading || (!!user && !isLocked);

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.white }, animation: 'slide_from_right' }}>
      <Stack.Screen name="index" options={{ animation: 'none' }} />
      <Stack.Screen name="(auth)" options={{ animation: 'none' }} />
      <Stack.Protected guard={accountOpen} redirectTo="/(auth)/login">
        <Stack.Screen name="home" options={{ animation: 'fade' }} />
        <Stack.Screen name="subsync" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const fontsReady = useAppFonts();
  /** Jenis sensor (Face ID/Touch ID/sidik jari) dideteksi sebelum layar pertama, agar label tidak berganti di tengah jalan. */
  const [bioReady, setBioReady] = useState(false);

  useEffect(() => {
    void biometricGate.prepare().finally(() => setBioReady(true));
  }, []);

  // Pulihkan sesi tersimpan sekali, setelah font & sensor biometrik siap (urutan sama seperti dulu saat
  // AuthProvider baru dipasang setelah splash). `bootstrap()` idempoten.
  useEffect(() => {
    if (fontsReady && bioReady) void useAuthStore.getState().bootstrap();
  }, [fontsReady, bioReady]);

  useEffect(() => {
    if (fontsReady && bioReady) SplashScreen.hideAsync().catch(() => {});
  }, [fontsReady, bioReady]);

  if (!fontsReady || !bioReady) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <PushProvider>
            <DevMenuProvider>
              <StatusBar style="dark" />
              <PushDevActions />
              <AuthNavigationGuard />
              <PushBridge />
              <SessionExpiredSheet />
            </DevMenuProvider>
          </PushProvider>
        </ToastProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
