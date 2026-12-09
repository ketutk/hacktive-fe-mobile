import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import { tokenStorage } from '../services/token-storage';
import { ApiError, ApiErrorResponse, ApiSuccessResponse } from './errors';
import { notifySessionExpired } from './session';

const CONFIG_BASE_URL: string =
  (Constants.expoConfig?.extra?.apiBaseUrl as string | undefined) ??
  process.env.EXPO_PUBLIC_API_BASE_URL ??
  'http://10.0.2.2:3000';

export const RAW_BASE_URL = CONFIG_BASE_URL.replace(/\/+$/, '');
export const API_V1_BASE_URL = `${RAW_BASE_URL}/api/v1`;

// Callback registered by AuthContext (via ./session) to show the "Sesi berakhir" sheet when session is dead
export { setOnSessionExpiredHandler } from './session';

export const apiClient = axios.create({
  baseURL: API_V1_BASE_URL,
  timeout: 15_000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Separate bare client for /auth/refresh and /health to avoid interceptor recursion
const refreshClient = axios.create({
  baseURL: API_V1_BASE_URL,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});

export interface BackendHealthStatus {
  /** "ok" | "degraded" */
  status: string;
  /** "connected" | "degraded" */
  database?: string;
  uptimeSeconds?: number;
}

/** `GET /health` (di luar /api/v1). Respons memakai envelope standar: `{ success, message, data }`. */
export async function checkBackendHealth(): Promise<BackendHealthStatus> {
  try {
    const res = await axios.get<ApiSuccessResponse<BackendHealthStatus>>(`${RAW_BASE_URL}/health`, {
      timeout: 5_000,
    });
    return res.data.data;
  } catch (e) {
    throw toApiError(e);
  }
}

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retried?: boolean;
  _skipAuthRefresh?: boolean;
}

let inFlightRefresh: Promise<string> | null = null;

async function rotateRefreshToken(): Promise<string> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async () => {
    const refreshToken = await tokenStorage.getRefreshToken();
    if (!refreshToken) {
      throw new ApiError(401, 'TOKEN_NOT_FOUND', 'No refresh token stored');
    }

    const res = await refreshClient.post<
      ApiSuccessResponse<{
        accessToken: string;
        refreshToken: string;
        expiresInSeconds: number;
        actorType: 'CUSTOMER';
      }>
    >('/auth/refresh', { refreshToken });

    const { accessToken, refreshToken: nextRefreshToken } = res.data.data;
    await tokenStorage.setTokens(accessToken, nextRefreshToken);
    return accessToken;
  })();

  try {
    return await inFlightRefresh;
  } finally {
    inFlightRefresh = null;
  }
}

// 1. Request interceptor: attach Bearer token + x-request-id
apiClient.interceptors.request.use(async (config) => {
  const token = await tokenStorage.getAccessToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (!config.headers['x-request-id']) {
    config.headers['x-request-id'] = Crypto.randomUUID();
  }
  return config;
});

// 2. Response interceptor: refresh ONLY on 401 TOKEN_EXPIRED, normalize all errors to ApiError
apiClient.interceptors.response.use(
  (response) => response,
  async (err: AxiosError<ApiErrorResponse>) => {
    const originalConfig = err.config as RetryableConfig | undefined;
    const status = err.response?.status ?? 0;
    const payload = err.response?.data?.error;
    const requestId =
      payload?.requestId ?? (err.response?.headers?.['x-request-id'] as string | undefined);

    if (!err.response) {
      throw new ApiError(
        0,
        err.code === 'ECONNABORTED' ? 'NETWORK_TIMEOUT' : 'NETWORK_ERROR',
        'Unable to reach wondr SubSync server. Check EXPO_PUBLIC_API_BASE_URL and backend status.'
      );
    }

    // Attempt single-flight refresh ONLY when Access JWT expired
    if (
      status === 401 &&
      payload?.code === 'TOKEN_EXPIRED' &&
      originalConfig &&
      !originalConfig._retried &&
      !originalConfig._skipAuthRefresh
    ) {
      originalConfig._retried = true;
      try {
        const newAccessToken = await rotateRefreshToken();
        originalConfig.headers.Authorization = `Bearer ${newAccessToken}`;
        return apiClient(originalConfig);
      } catch (refreshErr) {
        const e = toApiError(refreshErr);
        // Refresh gagal karena koneksi (tanpa respons server): sesi tetap disimpan, cukup laporkan gangguan jaringan.
        if (e.status === 0) throw e;
        await tokenStorage.clearSession();
        notifySessionExpired();
        throw e;
      }
    }

    // Account suspended or invalid/missing auth token -> clear session.
    // Hanya bila request membawa token: 401 untuk request tanpa sesi (mis. di layar login) bukan "sesi berakhir".
    const hadToken = !!originalConfig?.headers?.Authorization;
    if (
      hadToken &&
      ((status === 403 && payload?.code === 'ACCOUNT_SUSPENDED') ||
        (status === 401 && (payload?.code === 'INVALID_TOKEN' || payload?.code === 'UNAUTHORIZED' || payload?.code === 'TOKEN_REVOKED')))
    ) {
      await tokenStorage.clearSession();
      notifySessionExpired();
    }

    throw new ApiError(
      status,
      payload?.code ?? 'UNKNOWN_ERROR',
      payload?.message ?? err.message ?? 'Request failed',
      payload?.details,
      requestId
    );
  }
);

function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (axios.isAxiosError<ApiErrorResponse>(err)) {
    if (!err.response) {
      return new ApiError(0, err.code === 'ECONNABORTED' ? 'NETWORK_TIMEOUT' : 'NETWORK_ERROR', 'Unable to reach wondr SubSync server.');
    }
    const status = err.response.status;
    const payload = err.response?.data?.error;
    return new ApiError(
      status,
      payload?.code ?? 'REFRESH_FAILED',
      payload?.message ?? err.message,
      payload?.details,
      payload?.requestId
    );
  }
  return new ApiError(0, 'UNKNOWN_ERROR', err instanceof Error ? err.message : String(err));
}
