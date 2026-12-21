import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { GlobalErrorBridge, globalQueryCache } from '../src/features/app/GlobalErrorBridge';
import { PushBridge } from '../src/features/app/PushBridge';
import { SessionExpiredSheet } from '../src/ui/organisms/app/SessionExpiredSheet';
import { DevMenuProvider } from '../src/dev/DevMenu';
import { PushDevActions } from '../src/dev/PushDevActions';
import { useMockQuerySync } from '../src/hooks/queries';
import { QUERY_STALE_MS, useAppStateFocus } from '../src/hooks/useScreenRefresh';
import { biometricGate } from '../src/services/biometric-gate';
import { palette, useAppFonts } from '../src/theme';
import { PushProvider, ToastProvider } from '../src/ui';

SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient({
  queryCache: globalQueryCache,
  defaultOptions: { queries: { retry: 1, staleTime: QUERY_STALE_MS } },
});

/** Penjaga rute: belum login / terkunci → (auth)/login (M-01); sudah login → keluar dari (auth). */
/**
 * Rute yang boleh dibuka tanpa sesi aktif (belum login atau aplikasi terkunci). Hanya layar tanpa data akun:
 * Pusat Bantuan berisi FAQ dan kontak publik.
 */
const PUBLIC_ROUTES: readonly string[] = ['help'];

function AuthNavigationGuard() {
  const { user, isLoading, isLocked } = useAuth();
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

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.white }, animation: 'slide_from_right' }}>
      <Stack.Screen name="index" options={{ animation: 'none' }} />
      <Stack.Screen name="(auth)" options={{ animation: 'none' }} />
      <Stack.Screen name="home" options={{ animation: 'fade' }} />
      <Stack.Screen name="subsync" />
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

  useEffect(() => {
    if (fontsReady && bioReady) SplashScreen.hideAsync().catch(() => {});
  }, [fontsReady, bioReady]);

  if (!fontsReady || !bioReady) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AuthProvider>
            <PushProvider>
              <DevMenuProvider>
                <StatusBar style="dark" />
                <PushDevActions />
                <GlobalErrorBridge />
                <AuthNavigationGuard />
                <PushBridge />
                <SessionExpiredSheet />
              </DevMenuProvider>
            </PushProvider>
          </AuthProvider>
        </ToastProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
