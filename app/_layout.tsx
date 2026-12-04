import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { COLORS } from '../src/theme/colors';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 15_000,
    },
  },
});

function AuthNavigationGuard() {
  const { user, isLoading, isLocked } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const segs = segments as string[];
    const firstSegment = segs[0];
    const secondSegment = segs[1];
    const inAuthGroup = firstSegment === '(auth)';

    if (isLocked) {
      if (firstSegment !== '(auth)' || secondSegment !== 'unlock') {
        router.replace('/(auth)/unlock');
      }
      return;
    }

    if (!user) {
      if (!inAuthGroup || secondSegment === 'unlock') {
        router.replace('/(auth)/login');
      }
      return;
    }

    if (inAuthGroup || !firstSegment) {
      router.replace('/(tabs)');
    }
  }, [isLoading, isLocked, user, segments, router]);

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.primary },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: COLORS.bg },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="subscriptions/new"
        options={{ title: 'New Subscription Mandate', presentation: 'card' }}
      />
      <Stack.Screen
        name="subscriptions/[id]"
        options={{ title: 'Mandate Detail', presentation: 'card' }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <StatusBar style="light" />
          <AuthNavigationGuard />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
