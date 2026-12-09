import { AccountStatus } from './accounts.api';
import { BiometricAuthPayload } from './biometrics.api';
import { BillerCategory, BillerStatus, BillingNature } from './billers.api';
import { apiClient } from './client';
import { ApiSuccessResponse } from './errors';
import type { FailureCode } from './transactions.api';

export type MandateStatus = 'ACTIVE' | 'PAUSED' | 'TERMINATED';

/**
 * Field Fase 2 ditandai opsional: belum dikirim BE sampai tiket terkait selesai (lihat `be-spec/`).
 * UI wajib punya fallback saat nilainya `undefined`.
 */

/** be-spec/BE-06.md: kenaikan tarif yang belum disetujui. */
export interface PriceHikeDTO {
  detected: boolean;
  previousAmount: string;
  currentAmount: string;
  /** Angka 2 desimal tanpa simbol, mis. "20.97". Diformat FE dengan `formatPercent`. */
  increasePercent: string;
  detectedAt?: string;
}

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
  /** be-spec/BE-05.md */
  lastUsedAt?: string | null;
  /** be-spec/BE-05.md */
  inactiveDays?: number | null;
  /** be-spec/BE-05.md */
  isInactive?: boolean;
  /** be-spec/BE-06.md */
  priceHike?: PriceHikeDTO | null;
  /** be-spec/BE-10.md, mis. "MDT-20261202-0007" */
  mandateNumber?: string;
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
    /** be-spec/BE-10.md */
    referenceNumber?: string;
    /** be-spec/BE-10.md */
    failureCode?: FailureCode | null;
  }>;
  /** be-spec/BE-07.md: 6 bulan terakhir (termasuk bulan berjalan), urut naik, hanya bulan yang ada transaksi SUCCESS. */
  amountHistory?: Array<{ month: string; amount: string }>;
}

/** be-spec/BE-08.md */
export type PaymentStatus = 'PAID' | 'UPCOMING' | 'FAILED' | 'RETRY_QUEUE' | 'PAUSED';

/** be-spec/BE-08.md: rekening sumber dana utama vs sisa tagihan bulan ini. */
export interface FundingSummaryDTO {
  accountId: number;
  accountNumber: string;
  accountType: string;
  balance: string;
  isSufficient: boolean;
  /** "0.00" bila cukup */
  shortfall: string;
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
    /** be-spec/BE-08.md */
    paymentStatus?: PaymentStatus;
    /** be-spec/BE-08.md: transaksi bulan ini (untuk membuka struk), null bila belum ada. */
    transactionId?: number | null;
    /** be-spec/BE-05.md */
    isInactive?: boolean;
    /** be-spec/BE-06.md */
    priceHike?: PriceHikeDTO | null;
  }>;
  /** be-spec/BE-08.md: field ringkasan di bawah ini. */
  totalPaid?: string;
  totalUpcoming?: string;
  /** Integer 0–100 */
  paidPercent?: number;
  previousMonthTotal?: string;
  /** Boleh negatif. Disembunyikan FE bila `previousMonthTotal` = "0.00". */
  deltaFromPreviousMonth?: string;
  fundingSummary?: FundingSummaryDTO | null;
}

/** be-spec/BE-13.md: pengingat manual untuk tagihan yang belum bisa diautodebet. */
export interface ManualReminderRequest {
  billerId: number;
  customerRefNumber: string;
  /** 1–31 */
  dueDay: number;
}

export interface ManualReminderDTO {
  reminderId: number;
  billerId: number;
  billerCode: string;
  billerName: string;
  category: BillerCategory;
  customerRefNumber: string;
  dueDay: number;
  status: 'ACTIVE' | 'CANCELLED';
  createdAt: string;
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

  /** be-spec/BE-13.md */
  async createManualReminder(body: ManualReminderRequest): Promise<ManualReminderDTO> {
    const res = await apiClient.post<ApiSuccessResponse<ManualReminderDTO>>('/subscriptions/manual-reminders', body);
    return res.data.data;
  },

  /** be-spec/BE-06.md: "Tetap Lanjutkan" pada kenaikan tarif. */
  async acknowledgePriceHike(mandateId: number): Promise<MandateDTO> {
    const res = await apiClient.post<ApiSuccessResponse<MandateDTO>>(
      `/subscriptions/${mandateId}/price-hike/acknowledge`
    );
    return res.data.data;
  },
};
