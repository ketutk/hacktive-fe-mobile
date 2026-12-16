import type { AccountStatus, CustomerAccount } from '../api/accounts.api';
import type { LoginRequest, LoginResponse, CustomerProfile } from '../api/auth.api';
import type { BillInquiryResult, BillerCategory, CustomerBiller } from '../api/billers.api';
import type { PaginationMeta } from '../api/errors';
import type {
  DeviceTokenDTO,
  NotificationCategory,
  NotificationDTO,
  NotificationListParams,
  NotificationListResult,
  NotificationPreferenceDTO,
  RegisterDeviceTokenRequest,
  UpcomingPreviewDTO,
  UpdatePreferencesRequest,
} from '../api/notifications.api';
import type {
  FundingSummaryDTO,
  ManualReminderDTO,
  ManualReminderRequest,
  MandateDTO,
  MandateDetailDTO,
  MandateStatus,
  PaymentStatus,
  PriceHikeDTO,
  RegisterMandateRequest,
  SubscriptionCalendarDTO,
} from '../api/subscriptions.api';
import type {
  TransactionDTO,
  TransactionListParams,
  TransactionReceiptDTO,
} from '../api/transactions.api';

/**
 * Tipe tampilan = DTO BE. Field Fase 2 sudah ada di DTO sebagai opsional (lihat `be-spec/`):
 * di mode mock terisi, di mode API `undefined` sampai tiket BE selesai, jadi UI wajib punya fallback.
 */
export type PriceHikeInfo = PriceHikeDTO;
export type MandateExtras = Pick<MandateDTO, 'priceHike' | 'mandateNumber'>;
export type MandateView = MandateDTO;
export type MandateDetailView = MandateDetailDTO;
export type { PaymentStatus };
export type FundingSummary = FundingSummaryDTO;
export type CalendarView = SubscriptionCalendarDTO;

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
  /** be-spec/BE-06.md "Tetap Lanjutkan" (BE d8bc68d). Server lama tanpa route → ApiError NOT_IMPLEMENTED. */
  acknowledgePriceHike(mandateId: number): Promise<MandateView>;
  /** be-spec/BE-13.md (BE d8bc68d). Server lama tanpa route → ApiError NOT_IMPLEMENTED. */
  createManualReminder(body: ManualReminderRequest): Promise<ManualReminderDTO>;
}

export interface NotificationsRepo {
  list(params?: NotificationListParams): Promise<NotificationListResult>;
  markRead(notificationId: number): Promise<NotificationDTO>;
  markAllRead(category?: NotificationCategory): Promise<{ updatedCount: number; unreadCount: number }>;
  getPreferences(): Promise<NotificationPreferenceDTO>;
  updatePreferences(body: UpdatePreferencesRequest): Promise<NotificationPreferenceDTO>;
  getUpcomingPreview(): Promise<UpcomingPreviewDTO>;
  /** I-12: daftarkan token push perangkat ini untuk nasabah yang login. */
  registerDeviceToken(body: RegisterDeviceTokenRequest): Promise<DeviceTokenDTO>;
  /** I-12/I-02: nonaktifkan token saat logout supaya push tidak dikirim ke perangkat yang sudah keluar. */
  deactivateDeviceToken(deviceTokenId: number, opts?: { timeoutMs?: number }): Promise<DeviceTokenDTO>;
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
