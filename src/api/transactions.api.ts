import { BillerCategory } from './billers.api';
import { apiClient } from './client';
import { ApiPaginatedResponse, ApiSuccessResponse, PaginationMeta } from './errors';

export type TransactionStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'RETRY_QUEUE';

/** be-spec/BE-10.md: alasan gagal terstruktur. */
export type FailureCode =
  | 'INSUFFICIENT_BALANCE'
  | 'ACCOUNT_NOT_ELIGIBLE'
  | 'PARTNER_TIMEOUT'
  | 'PARTNER_UNAVAILABLE'
  | 'PARTNER_REJECTED'
  | 'BILLER_IN_MAINTENANCE'
  | 'MAX_RETRY_EXCEEDED'
  | 'UNKNOWN';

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
  /** be-spec/BE-10.md, mis. "PLN-POST-20261120-0042" */
  referenceNumber?: string;
  /** be-spec/BE-10.md: null bila SUCCESS/PENDING */
  failureCode?: FailureCode | null;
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
