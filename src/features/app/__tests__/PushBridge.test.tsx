import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import type { CustomerProfile } from '../../../api/auth.api';
import { repos } from '../../../data';
import { registerPushToken } from '../../../services/push.service';
import { useAuthStore } from '../../../stores/auth.store';
import { PushBridge } from '../PushBridge';

const mockRouter = { push: jest.fn() };
let mockSegments: string[] = [];
let mockResponse: unknown = null;

jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useSegments: () => mockSegments }));
jest.mock('expo-notifications', () => ({
  DEFAULT_ACTION_IDENTIFIER: 'default',
  useLastNotificationResponse: () => mockResponse,
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addPushTokenListener: jest.fn(() => ({ remove: jest.fn() })),
}));
jest.mock('../../../services/push.service', () => ({
  configurePush: jest.fn(async () => {}),
  registerPushToken: jest.fn(async () => 'registered'),
  forgetPushToken: jest.fn(async () => {}),
  unregisterPushToken: jest.fn(async () => {}),
}));
jest.mock('../../../data', () => ({ repos: { auth: {}, notifications: { markRead: jest.fn(async () => ({})) } }, isMock: () => true }));

const user: CustomerProfile = { userId: 1, cifNumber: 'C', email: 'a@b.co', fullName: 'Dimas', phoneNumber: '1', status: 'ACTIVE' };
const receiptHref = { pathname: '/subsync/receipt/[txId]', params: { txId: '42' } };
const tap = (id = 'n1') => ({
  actionIdentifier: 'default',
  notification: { date: 1, request: { identifier: id, content: { data: { notificationId: 7, referenceType: 'TRANSACTION', referenceId: '42' } } } },
});

async function renderBridge() {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  const ui = () => (
    <QueryClientProvider client={client}>
      <PushBridge />
    </QueryClientProvider>
  );
  const view = await render(ui());
  return { client, rerender: () => view.rerender(ui()) };
}

const setAuth = (state: Partial<ReturnType<typeof useAuthStore.getState>>) => act(async () => useAuthStore.setState(state));

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  mockSegments = ['home'];
  mockResponse = null;
  useAuthStore.setState({ user, isLoading: false, isLocked: false, needsBiometricOnboarding: false });
});

describe('PushBridge: ketukan notifikasi', () => {
  it('membuka struk dan menandai notifikasi terbaca saat app siap', async () => {
    // Arrange
    mockResponse = tap();

    // Act
    await renderBridge();

    // Assert
    expect(mockRouter.push).toHaveBeenCalledWith(receiptHref);
    expect(repos.notifications.markRead).toHaveBeenCalledWith(7);
  });

  it('menahan tujuan dan tidak memanggil server selama app terkunci', async () => {
    // Arrange
    useAuthStore.setState({ user: null, isLocked: true });
    mockSegments = ['(auth)', 'login'];
    mockResponse = tap();

    // Act
    await renderBridge();

    // Assert
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(repos.notifications.markRead).not.toHaveBeenCalled();
  });

  it('membuka tujuan yang tertunda setelah kunci dibuka', async () => {
    // Arrange
    useAuthStore.setState({ user: null, isLocked: true });
    mockSegments = ['(auth)', 'login'];
    mockResponse = tap();
    const { rerender } = await renderBridge();
    mockSegments = ['home'];

    // Act
    await setAuth({ user, isLocked: false });
    await rerender();

    // Assert
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
    expect(mockRouter.push).toHaveBeenCalledWith(receiptHref);
  });

  it('membuang tujuan tertunda saat sesi berakhir, sehingga nasabah berikutnya tidak melihat struk orang lain', async () => {
    // Arrange
    useAuthStore.setState({ user: null, isLocked: true });
    mockSegments = ['(auth)', 'login'];
    mockResponse = tap();
    const { rerender } = await renderBridge();
    await setAuth({ user: null, isLocked: false });
    mockSegments = ['home'];

    // Act
    await setAuth({ user: { ...user, userId: 2 } });
    await rerender();

    // Assert
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it('tidak memproses ketukan yang sama dua kali', async () => {
    // Arrange
    mockResponse = tap();
    const { rerender } = await renderBridge();
    mockResponse = tap();

    // Act
    await rerender();

    // Assert
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
  });
});

describe('PushBridge: pendaftaran token', () => {
  it('menunggu sampai onboarding biometrik selesai', async () => {
    // Arrange
    useAuthStore.setState({ needsBiometricOnboarding: true });

    // Act
    await renderBridge();

    // Assert
    expect(registerPushToken).not.toHaveBeenCalled();
  });

  it('tidak mendaftar ulang saat app dikunci lalu dibuka oleh nasabah yang sama', async () => {
    // Arrange
    await renderBridge();
    await setAuth({ user: null, isLocked: true });

    // Act
    await setAuth({ user, isLocked: false });

    // Assert
    expect(registerPushToken).toHaveBeenCalledTimes(1);
  });

  it('mendaftar lagi setelah logout dan login kembali', async () => {
    // Arrange
    await renderBridge();
    await setAuth({ user: null, isLocked: false });

    // Act
    await setAuth({ user });

    // Assert
    expect(registerPushToken).toHaveBeenCalledTimes(2);
  });
});

describe('PushBridge: notifikasi masuk saat app terbuka', () => {
  it('memuat ulang inbox', async () => {
    // Arrange
    const { client } = await renderBridge();
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    const listener = jest.mocked(Notifications.addNotificationReceivedListener).mock.calls[0][0];

    // Act
    await act(async () => listener({} as Notifications.Notification));

    // Assert
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['notifications'] });
  });
});
