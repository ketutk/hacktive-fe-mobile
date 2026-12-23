/**
 * Store autentikasi (Zustand). Menggantikan state di `AuthProvider`: komponen berlangganan lewat selector
 * (mis. `useAuthStore((s) => s.user)`) sehingga hanya re-render bila field yang dipakainya berubah.
 *
 * Aturan impor: modul ini tidak boleh mengimpor barrel `src/ui` atau komponen React mana pun.
 * Handler "sesi berakhir" didaftarkan lewat `api/session` (bukan sebaliknya) agar tidak terjadi siklus
 * api → stores → data → api.
 */
import { create } from 'zustand';
import type { CustomerProfile } from '../api/auth.api';
import { queryClient } from '../api/queryClient';
import { setOnSessionExpiredHandler } from '../api/session';
import { repos } from '../data';
import { biometricGate } from '../services/biometric-gate';
import { forgetPushToken, unregisterPushToken } from '../services/push.service';
import { tokenStorage } from '../services/token-storage';
import { isTemporaryError } from '../utils/errors';

export interface AuthState {
  user: CustomerProfile | null;
  /** true selama sesi tersimpan sedang dipulihkan saat aplikasi dibuka */
  isLoading: boolean;
  /** Sesi tersimpan menunggu unlock biometrik lokal (Q1). Layar M-01 menampilkan tombol Login biometrik. */
  isLocked: boolean;
  appLockEnabled: boolean;
  /** Setelah login email pertama: tawarkan unlock biometrik & enroll kunci (M01-5/6). */
  needsBiometricOnboarding: boolean;
  /** Token mati di tengah sesi (MX-1): UI menampilkan sheet "Sesi berakhir"; pengguna dipindah ke login setelah menekan "Masuk Lagi". */
  sessionExpired: boolean;

  /** Pulihkan sesi tersimpan saat aplikasi dibuka. Idempoten: hanya berjalan sekali. */
  bootstrap: () => Promise<void>;
  /** Dipanggil lapisan data (via `api/session`) saat token mati di tengah sesi. */
  markSessionExpired: () => void;
  acknowledgeSessionExpired: () => void;
  login: (email: string, password: string) => Promise<void>;
  unlockWithBiometrics: () => Promise<boolean>;
  unlockFallbackToPassword: () => Promise<void>;
  setAppLock: (enabled: boolean) => Promise<void>;
  completeBiometricOnboarding: () => Promise<void>;
  /** Tutup tawaran biometrik untuk sesi ini saja, tanpa menandai selesai: tampil lagi di login berikutnya (T-7). */
  dismissBiometricOnboarding: () => void;
  /** Keluar tapi sesi tetap tersimpan; masuk lagi cukup dengan biometrik (dipakai bila unlock biometrik aktif). */
  lock: () => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const onboardedKey = (userId: number) => `bio_onboarded_${userId}`;

// true selama nasabah sendiri yang mengakhiri sesi (Keluar / Masuk dengan email): token yang ternyata
// sudah kedaluwarsa saat itu bukan alasan menampilkan "Sesi berakhir". Bukan state reaktif.
let endingSession = false;
let bootstrapStarted = false;

export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null,
  isLoading: true,
  isLocked: false,
  appLockEnabled: false,
  needsBiometricOnboarding: false,
  sessionExpired: false,

  // Pulihkan sesi tersimpan. Mode mock juga: token mock menyimpan userId (state mock sendiri direset).
  bootstrap: async () => {
    if (bootstrapStarted) return;
    bootstrapStarted = true;
    try {
      const refreshToken = await tokenStorage.getRefreshToken();
      if (!refreshToken) return;
      const lock = await tokenStorage.getAppLockEnabled(await tokenStorage.getSessionUserId());
      set({ appLockEnabled: lock });
      // Kunci aktif = tetap terkunci, walau biometrik kini tidak tersedia (mis. sidik jari dihapus dari
      // perangkat): layar Login lalu menawarkan "Masuk dengan email". Dulu sesi dipulihkan langsung
      // sehingga siapa pun yang membuka app bisa masuk tanpa verifikasi.
      if (lock) {
        set({ isLocked: true });
        return;
      }
      const me = await repos.auth.getMe();
      await tokenStorage.setSessionUserId(me.user.userId);
      set({ user: me.user });
    } catch (e) {
      if (isTemporaryError(e)) {
        // Offline atau server gangguan saat membuka aplikasi: sesi tetap disimpan; tombol Login mencoba memulihkannya lagi.
        set({ isLocked: true });
        return;
      }
      await tokenStorage.clearSession();
      await forgetPushToken();
      set({ user: null, isLocked: false });
    } finally {
      set({ isLoading: false });
    }
  },

  // Tampilkan sheet di layar yang sedang dibuka; pindah ke login baru setelah pengguna mengonfirmasi.
  markSessionExpired: () => {
    if (endingSession) return;
    set({ sessionExpired: true });
  },

  acknowledgeSessionExpired: () => {
    void forgetPushToken();
    queryClient.clear();
    set({ sessionExpired: false, needsBiometricOnboarding: false, isLocked: false, user: null });
  },

  login: async (email, password) => {
    const res = await repos.auth.login({
      email: email.trim().toLowerCase(),
      password,
      deviceInfo: tokenStorage.getDeviceInfoLabel(),
    });
    await tokenStorage.setTokens(res.accessToken, res.refreshToken);
    await tokenStorage.setSessionUserId(res.user.userId);
    set({ appLockEnabled: await tokenStorage.getAppLockEnabled(res.user.userId) });
    queryClient.clear();
    const onboarded = await tokenStorage.getPref(onboardedKey(res.user.userId));
    set({ needsBiometricOnboarding: !onboarded, sessionExpired: false, isLocked: false, user: res.user });
  },

  unlockWithBiometrics: async () => {
    // Sesi bisa "terkunci" karena offline saat start walau unlock biometrik tidak diaktifkan: langsung pulihkan.
    if (get().appLockEnabled) {
      const ok = await biometricGate.unlockApp();
      if (!ok) return false;
    }
    try {
      const me = await repos.auth.getMe();
      // Instalasi lama belum menyimpan pemilik sesi.
      await tokenStorage.setSessionUserId(me.user.userId);
      queryClient.clear();
      set({ user: me.user, isLocked: false });
      return true;
    } catch (e) {
      // Gangguan koneksi atau server bukan alasan menghapus sesi; biarkan layar menampilkan pesannya.
      if (isTemporaryError(e)) throw e;
      await tokenStorage.clearSession();
      await forgetPushToken();
      set({ user: null, isLocked: false });
      return false;
    }
  },

  unlockFallbackToPassword: async () => {
    endingSession = true;
    try {
      // Bisa jadi nasabah lain yang akan masuk: push milik sesi ini dihentikan dulu.
      await unregisterPushToken();
      await tokenStorage.clearSession();
    } finally {
      endingSession = false;
      set({ sessionExpired: false, user: null, isLocked: false });
    }
  },

  // Hanya untuk nasabah yang sedang login (sheet onboarding biometrik).
  setAppLock: async (enabled) => {
    const { user } = get();
    if (!user) return;
    await tokenStorage.setAppLockEnabled(user.userId, enabled);
    set({ appLockEnabled: enabled });
  },

  completeBiometricOnboarding: async () => {
    const { user } = get();
    if (user) await tokenStorage.setPref(onboardedKey(user.userId), '1');
    set({ needsBiometricOnboarding: false });
  },

  dismissBiometricOnboarding: () => set({ needsBiometricOnboarding: false }),

  lock: () => {
    queryClient.clear();
    set({ user: null, isLocked: true });
  },

  logout: async () => {
    endingSession = true;
    try {
      // I-02/I-12: nonaktifkan token push selagi access token masih berlaku. Refresh token dibaca
      // sesudahnya karena DELETE bisa memicu refresh (rotasi token).
      await unregisterPushToken();
      const refreshToken = await tokenStorage.getRefreshToken();
      await repos.auth.logout(refreshToken ?? '').catch(() => {});
    } finally {
      endingSession = false;
      set({ sessionExpired: false });
      await tokenStorage.clearSession();
      queryClient.clear();
      set({ user: null, isLocked: false, needsBiometricOnboarding: false });
    }
  },

  refreshUser: async () => {
    const me = await repos.auth.getMe();
    set({ user: me.user });
  },
}));

// Didaftarkan sekali saat modul dimuat: client/mock memanggil `notifySessionExpired()` (MX-1).
setOnSessionExpiredHandler(() => useAuthStore.getState().markSessionExpired());
