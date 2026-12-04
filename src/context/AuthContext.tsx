import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, CustomerProfile, RegisterRequest } from '../api/auth.api';
import { setOnSessionExpiredHandler } from '../api/client';
import { biometricService } from '../services/biometric.service';
import { tokenStorage } from '../services/token-storage';

interface AuthContextValue {
  user: CustomerProfile | null;
  isLoading: boolean;
  isLocked: boolean;
  login: (email: string, password: string) => Promise<void>;
  registerAndLogin: (body: RegisterRequest) => Promise<void>;
  unlockWithBiometrics: () => Promise<boolean>;
  unlockFallbackToPassword: () => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<CustomerProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLocked, setIsLocked] = useState(false);

  const handleSessionExpired = useCallback(() => {
    setUser(null);
    setIsLocked(false);
  }, []);

  useEffect(() => {
    setOnSessionExpiredHandler(handleSessionExpired);
  }, [handleSessionExpired]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const refreshToken = await tokenStorage.getRefreshToken();
        if (!refreshToken) return;

        const appLockEnabled = await tokenStorage.getAppLockEnabled();
        if (appLockEnabled) {
          const avail = await biometricService.checkLocalAuthAvailability();
          if (avail.hasHardware && avail.isEnrolled) {
            if (active) setIsLocked(true);
            return;
          }
        }

        const me = await authApi.getMe();
        if (active) {
          setUser(me.user);
        }
      } catch {
        await tokenStorage.clearSession();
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

  const login = useCallback(async (email: string, password: string) => {
    const res = await authApi.login({
      email: email.trim().toLowerCase(),
      password,
      deviceInfo: tokenStorage.getDeviceInfoLabel(),
    });
    await tokenStorage.setTokens(res.accessToken, res.refreshToken);
    setIsLocked(false);
    setUser(res.user);
  }, []);

  const registerAndLogin = useCallback(
    async (body: RegisterRequest) => {
      await authApi.register({
        ...body,
        cifNumber: body.cifNumber.trim(),
        email: body.email.trim().toLowerCase(),
        fullName: body.fullName.trim(),
        phoneNumber: body.phoneNumber.trim(),
      });
      await login(body.email, body.password);
    },
    [login]
  );

  const unlockWithBiometrics = useCallback(async (): Promise<boolean> => {
    const ok = await biometricService.promptLocalAppUnlock('Unlock wondr SubSync Lite');
    if (!ok) return false;

    try {
      const me = await authApi.getMe();
      setUser(me.user);
      setIsLocked(false);
      return true;
    } catch {
      await tokenStorage.clearSession();
      setUser(null);
      setIsLocked(false);
      return false;
    }
  }, []);

  const unlockFallbackToPassword = useCallback(async () => {
    await tokenStorage.clearSession();
    setUser(null);
    setIsLocked(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      const refreshToken = await tokenStorage.getRefreshToken();
      if (refreshToken) {
        await authApi.logout(refreshToken).catch(() => {});
      }
    } finally {
      await tokenStorage.clearSession();
      setUser(null);
      setIsLocked(false);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const me = await authApi.getMe();
    setUser(me.user);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isLocked,
        login,
        registerAndLogin,
        unlockWithBiometrics,
        unlockFallbackToPassword,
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
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
