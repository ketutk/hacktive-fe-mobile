import { apiClient } from './client';
import { ApiSuccessResponse } from './errors';

export interface BiometricAuthPayload {
  deviceId: string;
  challenge: string;
  signature: string;
}

export const biometricsApi = {
  async enroll(deviceId: string, publicKey: string) {
    const res = await apiClient.post<
      ApiSuccessResponse<{ biometricId: number; deviceId: string; isActive: boolean }>
    >('/auth/biometrics/enroll', { deviceId, publicKey });
    return res.data.data;
  },

  async requestChallenge(deviceId: string) {
    const res = await apiClient.post<
      ApiSuccessResponse<{ challenge: string; expiresInSeconds: number }>
    >('/auth/biometrics/challenge', { deviceId });
    return res.data.data;
  },

  /** Standalone verification only — DO NOT call before POST /subscriptions! */
  async verify(payload: BiometricAuthPayload) {
    const res = await apiClient.post<
      ApiSuccessResponse<{ verified: boolean; biometricAssertionToken: string }>
    >('/auth/biometrics/verify', payload);
    return res.data.data;
  },

  async revoke(deviceId: string) {
    const res = await apiClient.delete<
      ApiSuccessResponse<{ deviceId: string; isActive: boolean }>
    >(`/auth/biometrics/${encodeURIComponent(deviceId)}`);
    return res.data.data;
  },
};
