import { apiClient } from './client';
import { ApiSuccessResponse } from './errors';

export type UserStatus = 'ACTIVE' | 'SUSPENDED';

export interface CustomerProfile {
  userId: number;
  cifNumber: string;
  email: string;
  fullName: string;
  phoneNumber: string;
  status: UserStatus;
}

export interface LoginRequest {
  email: string;
  password: string;
  deviceInfo?: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  actorType: 'CUSTOMER';
  user: CustomerProfile;
}

export interface RegisterRequest {
  cifNumber: string;
  email: string;
  password: string;
  fullName: string;
  phoneNumber: string;
}

export const authApi = {
  async register(body: RegisterRequest): Promise<{ user: CustomerProfile }> {
    const res = await apiClient.post<ApiSuccessResponse<{ user: CustomerProfile }>>(
      '/auth/customer/register',
      body
    );
    return res.data.data;
  },

  async login(body: LoginRequest): Promise<LoginResponse> {
    const res = await apiClient.post<ApiSuccessResponse<LoginResponse>>(
      '/auth/customer/login',
      body
    );
    return res.data.data;
  },

  async getMe(): Promise<{ actorType: 'CUSTOMER'; user: CustomerProfile }> {
    const res = await apiClient.get<
      ApiSuccessResponse<{ actorType: 'CUSTOMER'; user: CustomerProfile }>
    >('/auth/me');
    return res.data.data;
  },

  async logout(refreshToken: string): Promise<{ revoked: boolean }> {
    const res = await apiClient.post<ApiSuccessResponse<{ revoked: boolean }>>('/auth/logout', {
      refreshToken,
    });
    return res.data.data;
  },
};
