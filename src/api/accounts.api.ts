import { apiClient } from './client';
import { ApiSuccessResponse } from './errors';

export type AccountStatus = 'ACTIVE' | 'DORMANT' | 'BLOCKED';

export interface CustomerAccount {
  accountId: number;
  accountNumber: string;
  accountType: string;
  balance: string;
  currency: string;
  status: AccountStatus;
  createdAt: string;
}

export const accountsApi = {
  async getMyAccounts(status?: AccountStatus): Promise<CustomerAccount[]> {
    const res = await apiClient.get<ApiSuccessResponse<CustomerAccount[]>>('/accounts/me', {
      params: status ? { status } : undefined,
    });
    return res.data.data;
  },

  async getById(accountId: number): Promise<CustomerAccount> {
    const res = await apiClient.get<ApiSuccessResponse<CustomerAccount>>(
      `/accounts/${accountId}`
    );
    return res.data.data;
  },
};
