import type { AccountStatus, CustomerAccount } from '../api/accounts.api';
import type { LoginRequest, LoginResponse, CustomerProfile } from '../api/auth.api';
import type { BillInquiryResult, BillerCategory, CustomerBiller } from '../api/billers.api';
import type { PaginationMeta } from '../api/errors';
import type {
  NotificationCategory,
  NotificationDTO,
  NotificationListParams,
  NotificationListResult,
  NotificationPreferenceDTO,
  UpcomingPreviewDTO,
  UpdatePreferencesRequest,
} from '../api/notifications.api';
import type {
  MandateDTO,
  MandateDetailDTO,
  MandateStatus,
  RegisterMandateRequest,
  SubscriptionCalendarDTO,
} from '../api/subscriptions.api';
import type {
  TransactionDTO,
  TransactionListParams,
  TransactionReceiptDTO,
} from '../api/transactions.api';

/**
 * Field yang dibutuhkan UI tetapi BELUM ada di BE (lihat BE-HANDOFF.md). Di mode mock terisi;
 * di mode API bernilai undefined dan UI wajib punya fallback. Hapus tanda TODO saat BE sudah menyediakan.
 */
export interface PriceHikeInfo {
  detected: boolean;
  previousAmount: string;
  currentAmount: string;
  /** Contoh "20,3%" */
  increasePercent: string;
}

export interface MandateExtras {
  /** TODO(BE-05) */
  lastUsedAt?: string | null;
  /** TODO(BE-05) */
  inactiveDays?: number;
  /** TODO(BE-05) */
  isInactive?: boolean;
  /** TODO(BE-06) */
  priceHike?: PriceHikeInfo | null;
  /** TODO(BE-10) tampilan "MDT-20261202-0007" */
  mandateNumber?: string;
}

export type MandateView = MandateDTO & MandateExtras;
export type MandateDetailView = MandateDetailDTO & MandateExtras & {
  /** TODO(BE-07) 6 bulan terakhir, untuk grafik mini */
  amountHistory?: Array<{ month: string; amount: string }>;
};

export type PaymentStatus = 'PAID' | 'UPCOMING' | 'FAILED' | 'RETRY_QUEUE' | 'PAUSED';

export interface FundingSummary {
  accountId: number;
  accountNumber: string;
  accountType: string;
  balance: string;
  isSufficient: boolean;
  /** "0.00" bila cukup */
  shortfall: string;
}

/** TODO(BE-08): semua field tambahan di bawah. */
export interface CalendarView extends Omit<SubscriptionCalendarDTO, 'items'> {
  items: Array<
    SubscriptionCalendarDTO['items'][number] & {
      paymentStatus?: PaymentStatus;
      transactionId?: number | null;
    } & Pick<MandateExtras, 'isInactive' | 'priceHike'>
  >;
  totalPaid?: string;
  totalUpcoming?: string;
  paidPercent?: number;
  previousMonthTotal?: string;
  deltaFromPreviousMonth?: string;
  fundingSummary?: FundingSummary | null;
}

export interface AuthRepo {
  login(body: LoginRequest): Promise<LoginResponse>;
  getMe(): Promise<{ actorType: 'CUSTOMER'; user: CustomerProfile }>;
  logout(refreshToken: string): Promise<{ revoked: boolean }>;
}

export interface AccountsRepo {
  list(status?: AccountStatus): Promise<CustomerAccount[]>;
  getById(accountId: number): Promise<CustomerAccount>;
}

export interface BillersRepo {
  list(params?: {
    category?: BillerCategory;
    search?: string;
    status?: 'ACTIVE' | 'MAINTENANCE';
    page?: number;
    limit?: number;
  }): Promise<{ items: CustomerBiller[]; meta: PaginationMeta }>;
  getById(billerId: number): Promise<CustomerBiller>;
  inquiry(billerId: number, customerRefNumber: string): Promise<BillInquiryResult>;
}

export interface SubscriptionsRepo {
  register(body: RegisterMandateRequest): Promise<MandateView>;
  list(params?: { status?: MandateStatus; category?: BillerCategory }): Promise<MandateView[]>;
  getCalendar(month?: string): Promise<CalendarView>;
  getDetail(mandateId: number): Promise<MandateDetailView>;
  updateStatus(mandateId: number, status: MandateStatus, reason?: string): Promise<MandateView>;
  /** TODO(BE-06) "Tetap Lanjutkan" pada price hike. Belum ada di BE: mode API melempar NOT_IMPLEMENTED. */
  acknowledgePriceHike(mandateId: number): Promise<MandateView>;
}

export interface NotificationsRepo {
  list(params?: NotificationListParams): Promise<NotificationListResult>;
  markRead(notificationId: number): Promise<NotificationDTO>;
  markAllRead(category?: NotificationCategory): Promise<{ updatedCount: number; unreadCount: number }>;
  getPreferences(): Promise<NotificationPreferenceDTO>;
  updatePreferences(body: UpdatePreferencesRequest): Promise<NotificationPreferenceDTO>;
  getUpcomingPreview(): Promise<UpcomingPreviewDTO>;
}

export interface TransactionsRepo {
  list(params?: TransactionListParams): Promise<{ items: TransactionDTO[]; meta: PaginationMeta }>;
  getReceipt(transactionId: number): Promise<TransactionReceiptDTO>;
}

export interface Repos {
  auth: AuthRepo;
  accounts: AccountsRepo;
  billers: BillersRepo;
  subscriptions: SubscriptionsRepo;
  notifications: NotificationsRepo;
  transactions: TransactionsRepo;
}
