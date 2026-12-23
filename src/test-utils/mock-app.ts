import { mutateState, resetMock, setActiveUser, setLatencyScale } from '../mocks/store';
import { useAuthStore } from '../stores/auth.store';
import { useToastStore } from '../stores/toast.store';
import { NOW, makeUser } from './fixtures';
import { resetRouter } from './router';

/**
 * Menyiapkan app mode mock untuk test layar: jam palsu di `now`, data awal baru tanpa jeda jaringan, dan
 * Dimas (user 1) sudah masuk. Data awal: Spotify (mandat 1) dan Netflix (mandat 2) dari satu rekening.
 */
export function startMockApp(now: Date = NOW) {
  jest.useFakeTimers({ now });
  resetMock();
  setLatencyScale(0);
  setActiveUser(1);
  resetRouter();
  useToastStore.setState({ toast: null });
  useAuthStore.setState({ user: makeUser(), isLoading: false, isLocked: false, sessionExpired: false, needsBiometricOnboarding: false, appLockEnabled: false });
}

export function stopMockApp() {
  jest.restoreAllMocks();
  jest.useRealTimers();
}

export { mutateState };
