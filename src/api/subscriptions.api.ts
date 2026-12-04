import { AccountStatus } from './accounts.api';
import { BiometricAuthPayload } from './biometrics.api';
import { BillerCategory, BillerStatus, BillingNature } from './billers.api';
import { apiClient } from './client';
import { ApiSuccessResponse } from './errors';

export type MandateStatus = 'ACTIVE' | 'PAUSED' | 'TERMINATED';

export interface MandateDTO {
  mandateId: number;
  accountId: number;
  billerId: number;
  billerCode: string;
  billerName: string;
  category: BillerCategory;
  billingNature: BillingNature;
  customerRefNumber: string;
  billingCycleDay: number;
  isBiometricVerified: boolean;
  status: MandateStatus;
  lastDetectedAmount: string;
  bniFee: string;
  estimatedTotal: string;
  createdAt: string;
}

export interface MandateDetailDTO extends MandateDTO {
  account: {
    accountId: number;
    accountNumber: string;
    accountType: string;
    currency: string;
    status: AccountStatus;
  };
  biller: {
    billerId: number;
    billerCode: string;
    displayName: string;
    category: BillerCategory;
    billingNature: BillingNature;
    fixedAmount: string;
    bniFee: string;
    status: BillerStatus;
  };
  recentTransactions: Array<{
    transactionId: number;
    amount: string;
    feeAmount: string;
    totalDebited: string;
    status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'RETRY_QUEUE';
    responseCode: string | null;
    failureReason: string | null;
    retryCount: number;
    idempotencyKey: string;
    executedAt: string;
  }>;
}

export interface SubscriptionCalendarDTO {
  month: string;
  currency: 'IDR';
  totalEstimatedCommitment: string;
  totalEstimatedFees: string;
  totalEstimatedWithFees: string;
  activeCount: number;
  items: Array<{
    mandateId: number;
    billerId: number;
    billerCode: string;
    displayName: string;
    category: BillerCategory;
    billingNature: BillingNature;
    billingCycleDay: number;
    effectiveDueDate: string;
    estimatedAmount: string;
    bniFee: string;
    estimatedTotal: string;
    status: MandateStatus;
  }>;
}

export interface RegisterMandateRequest {
  accountId: number;
  billerId: number;
  customerRefNumber: string;
  billingCycleDay: number;
  biometricAuth: BiometricAuthPayload;
}

export const subscriptionsApi = {
  async register(body: RegisterMandateRequest): Promise<MandateDTO> {
    const res = await apiClient.post<ApiSuccessResponse<MandateDTO>>('/subscriptions', body);
    return res.data.data;
  },

  async list(params?: { status?: MandateStatus; category?: BillerCategory }): Promise<MandateDTO[]> {
    const res = await apiClient.get<ApiSuccessResponse<MandateDTO[]>>('/subscriptions', { params });
    return res.data.data;
  },

  async getCalendar(month?: string): Promise<SubscriptionCalendarDTO> {
    const res = await apiClient.get<ApiSuccessResponse<SubscriptionCalendarDTO>>(
      '/subscriptions/calendar',
      { params: month ? { month } : undefined }
    );
    return res.data.data;
  },

  async getDetail(mandateId: number): Promise<MandateDetailDTO> {
    const res = await apiClient.get<ApiSuccessResponse<MandateDetailDTO>>(
      `/subscriptions/${mandateId}`
    );
    return res.data.data;
  },

  async updateStatus(
    mandateId: number,
    status: MandateStatus,
    reason?: string
  ): Promise<MandateDTO> {
    const res = await apiClient.patch<ApiSuccessResponse<MandateDTO>>(
      `/subscriptions/${mandateId}/status`,
      { status, ...(reason ? { reason } : {}) }
    );
    return res.data.data;
  },
};
