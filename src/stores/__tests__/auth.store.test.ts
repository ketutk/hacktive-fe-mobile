import type { CustomerProfile } from '../../api/auth.api';

jest.mock('../../api/queryClient', () => ({ queryClient: { clear: jest.fn() } }));
jest.mock('../../data', () => ({ repos: { auth: { login: jest.fn(), getMe: jest.fn(), logout: jest.fn() } } }));
jest.mock('../../services/biometric-gate', () => ({ biometricGate: { unlockApp: jest.fn() } }));
jest.mock('../../services/push.service', () => ({ forgetPushToken: jest.fn(async () => {}), unregisterPushToken: jest.fn(async () => {}) }));

const dimas: CustomerProfile = { userId: 1, cifNumber: 'CIF1', email: 'dimas@example.com', fullName: 'Dimas', phoneNumber: '0812', status: 'ACTIVE' };
const ratna: CustomerProfile = { ...dimas, userId: 2, email: 'ratna@example.com', fullName: 'Ratna' };
const session = (user: CustomerProfile) => ({ accessToken: `a${user.userId}`, refreshToken: `r${user.userId}`, expiresInSeconds: 900, actorType: 'CUSTOMER', user });

/** Store menyimpan penanda di level modul (`bootstrapStarted`, `endingSession`), jadi dimuat ulang tiap test. */
function setup() {
  jest.resetModules();
  const { repos } = jest.requireMock<{ repos: { auth: { login: jest.Mock; getMe: jest.Mock; logout: jest.Mock } } }>('../../data');
  const { biometricGate } = jest.requireMock<{ biometricGate: { unlockApp: jest.Mock } }>('../../services/biometric-gate');
  const push = jest.requireMock<{ forgetPushToken: jest.Mock; unregisterPushToken: jest.Mock }>('../../services/push.service');
  const { queryClient } = jest.requireMock<{ queryClient: { clear: jest.Mock } }>('../../api/queryClient');
  const { ApiError } = jest.requireActual<typeof import('../../api/errors')>('../../api/errors');
  const { notifySessionExpired } = jest.requireActual<typeof import('../../api/session')>('../../api/session');
  const { tokenStorage } = jest.requireActual<typeof import('../../services/token-storage')>('../../services/token-storage');
  const { useAuthStore } = jest.requireActual<typeof import('../auth.store')>('../auth.store');
  repos.auth.logout.mockResolvedValue({ revoked: true });
  const offline = new ApiError(0, 'NETWORK_ERROR', 'offline');
  const rejected = new ApiError(401, 'TOKEN_REVOKED', 'revoked');
  return { auth: repos.auth, unlockApp: biometricGate.unlockApp, push, queryClient, ApiError, notifySessionExpired, tokenStorage, store: useAuthStore, offline, rejected };
}

/** Sesi tersimpan milik Dimas, seperti setelah app ditutup lalu dibuka lagi. */
async function withSavedSession(opts: { appLock?: boolean } = {}) {
  const ctx = setup();
  await ctx.tokenStorage.setTokens('a1', 'r1');
  await ctx.tokenStorage.setSessionUserId(1);
  if (opts.appLock) await ctx.tokenStorage.setAppLockEnabled(1, true);
  return ctx;
}

describe('bootstrap', () => {
  it('berhenti di keadaan belum login saat tidak ada sesi tersimpan', async () => {
    // Arrange
    const { store, auth } = setup();

    // Act
    await store.getState().bootstrap();

    // Assert
    expect(store.getState()).toMatchObject({ user: null, isLoading: false, isLocked: false });
    expect(auth.getMe).not.toHaveBeenCalled();
  });

  it('memulihkan nasabah dari sesi tersimpan', async () => {
    // Arrange
    const { store, auth } = await withSavedSession();
    auth.getMe.mockResolvedValue({ actorType: 'CUSTOMER', user: dimas });

    // Act
    await store.getState().bootstrap();

    // Assert
    expect(store.getState()).toMatchObject({ user: dimas, isLoading: false, isLocked: false });
  });

  it('tetap terkunci dan tidak meminta data akun saat kunci app aktif', async () => {
    // Arrange
    const { store, auth } = await withSavedSession({ appLock: true });

    // Act
    await store.getState().bootstrap();

    // Assert
    expect(store.getState()).toMatchObject({ user: null, isLocked: true, appLockEnabled: true, isLoading: false });
    expect(auth.getMe).not.toHaveBeenCalled();
  });

  it('menyimpan sesi dan mengunci app saat dibuka tanpa koneksi', async () => {
    // Arrange
    const { store, auth, tokenStorage, offline } = await withSavedSession();
    auth.getMe.mockRejectedValue(offline);

    // Act
    await store.getState().bootstrap();

    // Assert
    expect(store.getState()).toMatchObject({ user: null, isLocked: true, isLoading: false });
    expect(await tokenStorage.getRefreshToken()).toBe('r1');
  });

  it('menyimpan sesi dan mengunci app saat server sedang gangguan', async () => {
    // Arrange
    const { store, auth, tokenStorage, push, ApiError } = await withSavedSession();
    auth.getMe.mockRejectedValue(new ApiError(503, 'SERVICE_UNAVAILABLE', 'x'));

    // Act
    await store.getState().bootstrap();

    // Assert
    expect(store.getState()).toMatchObject({ user: null, isLocked: true, isLoading: false });
    expect(await tokenStorage.getRefreshToken()).toBe('r1');
    expect(push.forgetPushToken).not.toHaveBeenCalled();
  });

  it('menghapus sesi dan token push saat token ditolak server', async () => {
    // Arrange
    const { store, auth, tokenStorage, push, rejected } = await withSavedSession();
    auth.getMe.mockRejectedValue(rejected);

    // Act
    await store.getState().bootstrap();

    // Assert
    expect(store.getState()).toMatchObject({ user: null, isLocked: false, isLoading: false });
    expect(await tokenStorage.getRefreshToken()).toBeNull();
    expect(push.forgetPushToken).toHaveBeenCalledTimes(1);
  });

  it('hanya berjalan sekali walau dipanggil dua kali', async () => {
    // Arrange
    const { store, auth } = await withSavedSession();
    auth.getMe.mockResolvedValue({ actorType: 'CUSTOMER', user: dimas });

    // Act
    await Promise.all([store.getState().bootstrap(), store.getState().bootstrap()]);

    // Assert
    expect(auth.getMe).toHaveBeenCalledTimes(1);
  });
});

describe('login', () => {
  it('merapikan email tanpa mengubah password', async () => {
    // Arrange
    const { store, auth } = setup();
    auth.login.mockResolvedValue(session(dimas));

    // Act
    await store.getState().login('  Dimas@Example.COM ', ' Rahasia ');

    // Assert
    expect(auth.login).toHaveBeenCalledWith(expect.objectContaining({ email: 'dimas@example.com', password: ' Rahasia ' }));
  });

  it('menyimpan sesi, mengosongkan cache nasabah sebelumnya, dan menawarkan biometrik', async () => {
    // Arrange
    const { store, auth, tokenStorage, queryClient } = setup();
    auth.login.mockResolvedValue(session(dimas));

    // Act
    await store.getState().login('dimas@example.com', 'x');

    // Assert
    expect(store.getState()).toMatchObject({ user: dimas, isLocked: false, needsBiometricOnboarding: true });
    expect(await tokenStorage.getRefreshToken()).toBe('r1');
    expect(await tokenStorage.getSessionUserId()).toBe(1);
    expect(queryClient.clear).toHaveBeenCalledTimes(1);
  });

  it('tidak menawarkan biometrik lagi setelah onboarding selesai', async () => {
    // Arrange
    const { store, auth } = setup();
    auth.login.mockResolvedValue(session(dimas));
    await store.getState().login('dimas@example.com', 'x');
    await store.getState().completeBiometricOnboarding();
    await store.getState().logout();

    // Act
    await store.getState().login('dimas@example.com', 'x');

    // Assert
    expect(store.getState().needsBiometricOnboarding).toBe(false);
  });

  it('menawarkan biometrik lagi di login berikutnya setelah hanya ditutup', async () => {
    // Arrange
    const { store, auth } = setup();
    auth.login.mockResolvedValue(session(dimas));
    await store.getState().login('dimas@example.com', 'x');
    store.getState().dismissBiometricOnboarding();
    await store.getState().logout();

    // Act
    await store.getState().login('dimas@example.com', 'x');

    // Assert
    expect(store.getState().needsBiometricOnboarding).toBe(true);
  });

  it('tidak menyimpan apa pun saat kredensial salah', async () => {
    // Arrange
    const { store, auth, tokenStorage, ApiError } = setup();
    auth.login.mockRejectedValue(new ApiError(401, 'INVALID_CREDENTIALS', 'x'));

    // Act
    const attempt = store.getState().login('dimas@example.com', 'salah');

    // Assert
    await expect(attempt).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(store.getState().user).toBeNull();
    expect(await tokenStorage.getAccessToken()).toBeNull();
  });

  it('tidak menerapkan kunci app nasabah lain di HP yang sama', async () => {
    // Arrange
    const { store, auth, tokenStorage } = setup();
    auth.login.mockResolvedValueOnce(session(dimas)).mockResolvedValueOnce(session(ratna));
    await store.getState().login('dimas@example.com', 'x');
    await store.getState().setAppLock(true);
    await store.getState().logout();

    // Act
    await store.getState().login('ratna@example.com', 'x');

    // Assert
    expect(store.getState().appLockEnabled).toBe(false);
    expect(await tokenStorage.getAppLockEnabled(1)).toBe(true);
  });
});

describe('unlockWithBiometrics', () => {
  it('membuka app setelah biometrik dikenali', async () => {
    // Arrange
    const { store, auth, unlockApp } = await withSavedSession({ appLock: true });
    await store.getState().bootstrap();
    unlockApp.mockResolvedValue(true);
    auth.getMe.mockResolvedValue({ actorType: 'CUSTOMER', user: dimas });

    // Act
    const ok = await store.getState().unlockWithBiometrics();

    // Assert
    expect(ok).toBe(true);
    expect(store.getState()).toMatchObject({ user: dimas, isLocked: false });
  });

  it('tetap terkunci tanpa meminta data akun saat biometrik gagal', async () => {
    // Arrange
    const { store, auth, unlockApp } = await withSavedSession({ appLock: true });
    await store.getState().bootstrap();
    unlockApp.mockResolvedValue(false);

    // Act
    const ok = await store.getState().unlockWithBiometrics();

    // Assert
    expect(ok).toBe(false);
    expect(store.getState()).toMatchObject({ user: null, isLocked: true });
    expect(auth.getMe).not.toHaveBeenCalled();
  });

  it('meneruskan error koneksi tanpa menghapus sesi', async () => {
    // Arrange
    const { store, auth, unlockApp, tokenStorage, offline } = await withSavedSession({ appLock: true });
    await store.getState().bootstrap();
    unlockApp.mockResolvedValue(true);
    auth.getMe.mockRejectedValue(offline);

    // Act
    const attempt = store.getState().unlockWithBiometrics();

    // Assert
    await expect(attempt).rejects.toBe(offline);
    expect(store.getState().isLocked).toBe(true);
    expect(await tokenStorage.getRefreshToken()).toBe('r1');
  });

  it('meneruskan gangguan server tanpa menghapus sesi atau membuka kunci', async () => {
    // Arrange
    const { store, auth, unlockApp, tokenStorage, push, ApiError } = await withSavedSession({ appLock: true });
    await store.getState().bootstrap();
    unlockApp.mockResolvedValue(true);
    const down = new ApiError(503, 'SERVICE_UNAVAILABLE', 'x');
    auth.getMe.mockRejectedValue(down);

    // Act
    const attempt = store.getState().unlockWithBiometrics();

    // Assert
    await expect(attempt).rejects.toBe(down);
    expect(store.getState()).toMatchObject({ user: null, isLocked: true });
    expect(await tokenStorage.getRefreshToken()).toBe('r1');
    expect(push.forgetPushToken).not.toHaveBeenCalled();
  });

  it('memulihkan sesi tanpa biometrik saat terkunci hanya karena offline', async () => {
    // Arrange
    const { store, auth, unlockApp, offline } = await withSavedSession();
    auth.getMe.mockRejectedValueOnce(offline).mockResolvedValueOnce({ actorType: 'CUSTOMER', user: dimas });
    await store.getState().bootstrap();

    // Act
    const ok = await store.getState().unlockWithBiometrics();

    // Assert
    expect(ok).toBe(true);
    expect(unlockApp).not.toHaveBeenCalled();
  });

  it('menghapus sesi saat token sudah dicabut server', async () => {
    // Arrange
    const { store, auth, unlockApp, tokenStorage, rejected } = await withSavedSession({ appLock: true });
    await store.getState().bootstrap();
    unlockApp.mockResolvedValue(true);
    auth.getMe.mockRejectedValue(rejected);

    // Act
    const ok = await store.getState().unlockWithBiometrics();

    // Assert
    expect(ok).toBe(false);
    expect(store.getState()).toMatchObject({ user: null, isLocked: false });
    expect(await tokenStorage.getRefreshToken()).toBeNull();
  });
});

describe('logout', () => {
  async function loggedIn() {
    const ctx = setup();
    ctx.auth.login.mockResolvedValue(session(dimas));
    await ctx.store.getState().login('dimas@example.com', 'x');
    ctx.queryClient.clear.mockClear();
    return ctx;
  }

  it('menonaktifkan token push selagi sesi masih ada, lalu mencabut sesi di server', async () => {
    // Arrange
    const { store, auth, push, tokenStorage } = await loggedIn();
    const steps: string[] = [];
    push.unregisterPushToken.mockImplementation(async () => void steps.push(`push:${await tokenStorage.getAccessToken()}`));
    auth.logout.mockImplementation(async (token: string) => void steps.push(`logout:${token}`));

    // Act
    await store.getState().logout();

    // Assert
    expect(steps).toEqual(['push:a1', 'logout:r1']);
  });

  it('tetap membersihkan data di HP saat server gagal dihubungi', async () => {
    // Arrange
    const { store, auth, tokenStorage, queryClient, offline } = await loggedIn();
    auth.logout.mockRejectedValue(offline);

    // Act
    await store.getState().logout();

    // Assert
    expect(store.getState()).toMatchObject({ user: null, isLocked: false, needsBiometricOnboarding: false });
    expect(await tokenStorage.getRefreshToken()).toBeNull();
    expect(queryClient.clear).toHaveBeenCalledTimes(1);
  });

  it('tidak menampilkan "Sesi berakhir" saat token ternyata sudah mati ketika keluar', async () => {
    // Arrange
    const { store, auth, notifySessionExpired } = await loggedIn();
    auth.logout.mockImplementation(async () => notifySessionExpired());

    // Act
    await store.getState().logout();

    // Assert
    expect(store.getState().sessionExpired).toBe(false);
  });
});

describe('sesi berakhir', () => {
  it('menampilkan sheet tanpa langsung mengeluarkan nasabah dari layar', async () => {
    // Arrange
    const { store, auth, notifySessionExpired } = setup();
    auth.login.mockResolvedValue(session(dimas));
    await store.getState().login('dimas@example.com', 'x');

    // Act
    notifySessionExpired();

    // Assert
    expect(store.getState()).toMatchObject({ sessionExpired: true, user: dimas });
  });

  it('mengosongkan data nasabah dan token push setelah dikonfirmasi', async () => {
    // Arrange
    const { store, auth, push, queryClient, notifySessionExpired } = setup();
    auth.login.mockResolvedValue(session(dimas));
    await store.getState().login('dimas@example.com', 'x');
    queryClient.clear.mockClear();
    notifySessionExpired();

    // Act
    store.getState().acknowledgeSessionExpired();

    // Assert
    expect(store.getState()).toMatchObject({ sessionExpired: false, user: null, isLocked: false });
    expect(queryClient.clear).toHaveBeenCalledTimes(1);
    expect(push.forgetPushToken).toHaveBeenCalledTimes(1);
  });
});

describe('kunci dan ganti akun', () => {
  it('lock menyembunyikan data nasabah tetapi menyimpan sesinya', async () => {
    // Arrange
    const { store, auth, tokenStorage, queryClient } = setup();
    auth.login.mockResolvedValue(session(dimas));
    await store.getState().login('dimas@example.com', 'x');
    queryClient.clear.mockClear();

    // Act
    store.getState().lock();

    // Assert
    expect(store.getState()).toMatchObject({ user: null, isLocked: true });
    expect(queryClient.clear).toHaveBeenCalledTimes(1);
    expect(await tokenStorage.getRefreshToken()).toBe('r1');
  });

  it('"Masuk dengan email" menghentikan push dan menghapus sesi yang terkunci', async () => {
    // Arrange
    const { store, push, tokenStorage } = await withSavedSession({ appLock: true });
    await store.getState().bootstrap();

    // Act
    await store.getState().unlockFallbackToPassword();

    // Assert
    expect(push.unregisterPushToken).toHaveBeenCalledTimes(1);
    expect(await tokenStorage.getRefreshToken()).toBeNull();
    expect(store.getState()).toMatchObject({ user: null, isLocked: false });
  });

  it('mengabaikan setAppLock saat belum ada nasabah yang login', async () => {
    // Arrange
    const { store } = setup();

    // Act
    await store.getState().setAppLock(true);

    // Assert
    expect(store.getState().appLockEnabled).toBe(false);
  });

  it('refreshUser memperbarui profil nasabah', async () => {
    // Arrange
    const { store, auth } = setup();
    auth.getMe.mockResolvedValue({ actorType: 'CUSTOMER', user: ratna });

    // Act
    await store.getState().refreshUser();

    // Assert
    expect(store.getState().user).toEqual(ratna);
  });
});
