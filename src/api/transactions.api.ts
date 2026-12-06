import { BillerCategory } from './billers.api';
import { apiClient } from './client';
import { ApiPaginatedResponse, ApiSuccessResponse, PaginationMeta } from './errors';

export type TransactionStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'RETRY_QUEUE';

export interface TransactionDTO {
  transactionId: number;
  mandateId: number;
  accountId: number | null;
  accountNumber: string | null;
  billerId: number | null;
  billerCode: string | null;
  billerName: string | null;
  category: BillerCategory | null;
  customerRefNumber: string | null;
  amount: string;
  feeAmount: string;
  totalDebited: string;
  status: TransactionStatus;
  responseCode: string | null;
  failureReason: string | null;
  retryCount: number;
  idempotencyKey: string;
  executedAt: string;
}

export interface TransactionReceiptDTO extends TransactionDTO {
  accountType: string | null;
  currency: string | null;
  billingCycleDay: number | null;
}

export interface TransactionListParams {
  page?: number;
  limit?: number;
  status?: TransactionStatus;
  mandateId?: number;
  /** YYYY-MM-DD, dibaca sebagai batas hari WIB. */
  fromDate?: string;
  toDate?: string;
}

export const transactionsApi = {
  async list(params?: TransactionListParams): Promise<{ items: TransactionDTO[]; meta: PaginationMeta }> {
    const res = await apiClient.get<ApiPaginatedResponse<TransactionDTO[]>>('/transactions', { params });
    return { items: res.data.data, meta: res.data.meta };
  },

  async getReceipt(transactionId: number): Promise<TransactionReceiptDTO> {
    const res = await apiClient.get<ApiSuccessResponse<TransactionReceiptDTO>>(
      `/transactions/${transactionId}/receipt`
    );
    return res.data.data;
  },
};
