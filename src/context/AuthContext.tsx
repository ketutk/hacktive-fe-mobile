import { useQueryClient } from '@tanstack/react-query';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { setOnSessionExpiredHandler } from '../api/client';
import type { CustomerProfile } from '../api/auth.api';
import { repos } from '../data';
import { biometricGate } from '../services/biometric-gate';
import { forgetPushToken, unregisterPushToken } from '../services/push.service';
import { tokenStorage } from '../services/token-storage';
import { isNetworkError } from '../utils/errors';

interface AuthContextValue {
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

const AuthContext = createContext<AuthContextValue | null>(null);
const onboardedKey = (userId: number) => `bio_onboarded_${userId}`;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<CustomerProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [appLockEnabled, setAppLockEnabled] = useState(false);
  const [needsBiometricOnboarding, setNeedsOnboarding] = useState(false);

  const [sessionExpired, setSessionExpired] = useState(false);
  // true selama nasabah sendiri yang mengakhiri sesi (Keluar / Masuk dengan email): token yang ternyata
  // sudah kedaluwarsa saat itu bukan alasan menampilkan "Sesi berakhir".
  const endingSession = useRef(false);

  // Tampilkan sheet di layar yang sedang dibuka; pindah ke login baru setelah pengguna mengonfirmasi.
  const handleSessionExpired = useCallback(() => {
    if (endingSession.current) return;
    setSessionExpired(true);
  }, []);

  const acknowledgeSessionExpired = useCallback(() => {
    void forgetPushToken();
    qc.clear();
    setSessionExpired(false);
    setNeedsOnboarding(false);
    setIsLocked(false);
    setUser(null);
  }, [qc]);

  useEffect(() => {
    setOnSessionExpiredHandler(handleSessionExpired);
  }, [handleSessionExpired]);

  // Pulihkan sesi tersimpan. Mode mock juga: token mock menyimpan userId (state mock sendiri direset).
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const refreshToken = await tokenStorage.getRefreshToken();
        if (!refreshToken) return;
        const lock = await tokenStorage.getAppLockEnabled(await tokenStorage.getSessionUserId());
        if (active) setAppLockEnabled(lock);
        // Kunci aktif = tetap terkunci, walau biometrik kini tidak tersedia (mis. sidik jari dihapus dari
        // perangkat): layar Login lalu menawarkan "Masuk dengan email". Dulu sesi dipulihkan langsung
        // sehingga siapa pun yang membuka app bisa masuk tanpa verifikasi.
        if (lock) {
          if (active) setIsLocked(true);
          return;
        }
        const me = await repos.auth.getMe();
        await tokenStorage.setSessionUserId(me.user.userId);
        if (active) setUser(me.user);
      } catch (e) {
        if (isNetworkError(e)) {
          // Offline saat membuka aplikasi: sesi tetap disimpan; tombol Login mencoba memulihkannya lagi.
          if (active) setIsLocked(true);
          return;
        }
        await tokenStorage.clearSession();
        await forgetPushToken();
        if (active) {
          setUser(null);
          setIsLocked(false);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await repos.auth.login({
        email: email.trim().toLowerCase(),
        password,
        deviceInfo: tokenStorage.getDeviceInfoLabel(),
      });
      await tokenStorage.setTokens(res.accessToken, res.refreshToken);
      await tokenStorage.setSessionUserId(res.user.userId);
      setAppLockEnabled(await tokenStorage.getAppLockEnabled(res.user.userId));
      qc.clear();
      const onboarded = await tokenStorage.getPref(onboardedKey(res.user.userId));
      setNeedsOnboarding(!onboarded);
      setSessionExpired(false);
      setIsLocked(false);
      setUser(res.user);
    },
    [qc]
  );

  const unlockWithBiometrics = useCallback(async (): Promise<boolean> => {
    // Sesi bisa "terkunci" karena offline saat start walau unlock biometrik tidak diaktifkan: langsung pulihkan.
    if (appLockEnabled) {
      const ok = await biometricGate.unlockApp();
      if (!ok) return false;
    }
    try {
      const me = await repos.auth.getMe();
      // Instalasi lama belum menyimpan pemilik sesi.
      await tokenStorage.setSessionUserId(me.user.userId);
      qc.clear();
      setUser(me.user);
      setIsLocked(false);
      return true;
    } catch (e) {
      // Gangguan koneksi bukan alasan menghapus sesi; biarkan layar menampilkan pesannya.
      if (isNetworkError(e)) throw e;
      await tokenStorage.clearSession();
      await forgetPushToken();
      setUser(null);
      setIsLocked(false);
      return false;
    }
  }, [qc, appLockEnabled]);

  const unlockFallbackToPassword = useCallback(async () => {
    endingSession.current = true;
    try {
      // Bisa jadi nasabah lain yang akan masuk: push milik sesi ini dihentikan dulu.
      await unregisterPushToken();
      await tokenStorage.clearSession();
    } finally {
      endingSession.current = false;
      setSessionExpired(false);
      setUser(null);
      setIsLocked(false);
    }
  }, []);

  // Hanya untuk nasabah yang sedang login (sheet onboarding biometrik).
  const setAppLock = useCallback(
    async (enabled: boolean) => {
      if (!user) return;
      await tokenStorage.setAppLockEnabled(user.userId, enabled);
      setAppLockEnabled(enabled);
    },
    [user]
  );

  const completeBiometricOnboarding = useCallback(async () => {
    if (user) await tokenStorage.setPref(onboardedKey(user.userId), '1');
    setNeedsOnboarding(false);
  }, [user]);

  const dismissBiometricOnboarding = useCallback(() => setNeedsOnboarding(false), []);

  const lock = useCallback(() => {
    qc.clear();
    setUser(null);
    setIsLocked(true);
  }, [qc]);

  const logout = useCallback(async () => {
    endingSession.current = true;
    try {
      // I-02/I-12: nonaktifkan token push selagi access token masih berlaku. Refresh token dibaca
      // sesudahnya karena DELETE bisa memicu refresh (rotasi token).
      await unregisterPushToken();
      const refreshToken = await tokenStorage.getRefreshToken();
      await repos.auth.logout(refreshToken ?? '').catch(() => {});
    } finally {
      endingSession.current = false;
      setSessionExpired(false);
      await tokenStorage.clearSession();
      qc.clear();
      setUser(null);
      setIsLocked(false);
      setNeedsOnboarding(false);
    }
  }, [qc]);

  const refreshUser = useCallback(async () => {
    const me = await repos.auth.getMe();
    setUser(me.user);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isLocked,
        appLockEnabled,
        needsBiometricOnboarding,
        sessionExpired,
        acknowledgeSessionExpired,
        login,
        unlockWithBiometrics,
        unlockFallbackToPassword,
        setAppLock,
        completeBiometricOnboarding,
        dismissBiometricOnboarding,
        lock,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
