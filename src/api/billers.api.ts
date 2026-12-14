import { apiClient } from './client';
import { ApiPaginatedResponse, ApiSuccessResponse, PaginationMeta } from './errors';

export type BillerCategory = 'STREAMING' | 'UTILITIES' | 'SAAS' | 'TELCO';
export type BillingNature = 'FIXED' | 'DYNAMIC';
export type BillerStatus = 'ACTIVE' | 'MAINTENANCE' | 'INACTIVE';

export interface CustomerBiller {
  billerId: number;
  billerCode: string;
  displayName: string;
  category: BillerCategory;
  billingNature: BillingNature;
  fixedAmount: string;
  bniFee: string;
  merchantFee: string;
  totalEstimated: string;
  regexValidator: string | null;
  logoUrl: string | null;
  status: BillerStatus;
  /** be-spec/BE-14.md: perkiraan aktif kembali (ISO) saat MAINTENANCE, null bila tidak dijadwalkan. BE lama tidak mengirimnya. */
  maintenanceUntil?: string | null;
}

export interface BillInquiryResult {
  billerId: number;
  billerCode: string;
  customerRefNumber: string;
  billingNature: BillingNature;
  amount: string;
  bniFee: string;
  totalPayable: string;
  currency: 'IDR';
  customerName?: string;
  /** be-spec/BE-12.md: saran tanggal tagih 1–31, null bila tidak diketahui. */
  billingCycleDay?: number | null;
}

export const billersApi = {
  async list(params?: {
    category?: BillerCategory;
    search?: string;
    status?: 'ACTIVE' | 'MAINTENANCE';
    page?: number;
    limit?: number;
  }): Promise<{ items: CustomerBiller[]; meta: PaginationMeta }> {
    const res = await apiClient.get<ApiPaginatedResponse<CustomerBiller[]>>('/billers', {
      params,
    });
    return { items: res.data.data, meta: res.data.meta };
  },

  async getById(billerId: number): Promise<CustomerBiller> {
    const res = await apiClient.get<ApiSuccessResponse<CustomerBiller>>(`/billers/${billerId}`);
    return res.data.data;
  },

  async inquiry(billerId: number, customerRefNumber: string): Promise<BillInquiryResult> {
    const res = await apiClient.post<ApiSuccessResponse<BillInquiryResult>>(
      `/billers/${billerId}/inquiry`,
      { customerRefNumber: customerRefNumber.trim() }
    );
    return res.data.data;
  },
};

export function validateCustomerRef(value: string, regexValidator: string | null): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 100) return false;
  if (!regexValidator) return true;
  try {
    return new RegExp(regexValidator).test(trimmed);
  } catch {
    return true;
  }
}
