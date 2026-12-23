import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastProvider } from '../ui/organisms/Toast';

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

/** Tanpa retry supaya error langsung tampil; `gcTime` tak terbatas supaya tidak ada timer tersisa setelah test. */
export const makeQueryClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });

export function makeWrapper(client: QueryClient = makeQueryClient()) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <SafeAreaProvider initialMetrics={METRICS}>
        <QueryClientProvider client={client}>
          <ToastProvider>{children}</ToastProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    );
  };
}

/** Render dengan provider yang sama seperti `app/_layout.tsx` (React Query, safe area, toast). */
export async function renderWithProviders(ui: ReactElement) {
  const client = makeQueryClient();
  const view = await render(ui, { wrapper: makeWrapper(client) });
  return { client, ...view };
}
