import { apiClient } from './client';
import { ApiPaginatedResponse, ApiSuccessResponse, PaginationMeta } from './errors';

export type NotificationCategory = 'SUBSCRIPTION' | 'TRANSACTION' | 'SECURITY' | 'OPERATIONS' | 'SYSTEM' | 'PROMO';

export interface NotificationDTO {
  notificationId: number;
  userId: number | null;
  adminId: number | null;
  category: NotificationCategory;
  /** Contoh: MANDATE_REMINDER, PRICE_HIKE_ALERT, DEBIT_SUCCESS, DEBIT_FAILED */
  eventType: string;
  title: string;
  body: string;
  referenceType: string | null;
  referenceId: string | null;
  metadata: Record<string, unknown> | null;
  channel: 'IN_APP' | 'PUSH' | 'BOTH';
  deliveryStatus: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationListResult {
  unreadCount: number;
  items: NotificationDTO[];
  meta: PaginationMeta;
}

export interface NotificationPreferenceDTO {
  prefId: number;
  userId: number;
  daysBefore: number;
  isEnabled: boolean;
  alertOnPriceHike: boolean;
  /** be-spec/BE-04.md */
  alertOnInactivity?: boolean;
  /** be-spec/BE-04.md */
  sendEReceipt?: boolean;
  updatedAt: string;
}

export interface UpdatePreferencesRequest {
  /** be-spec/BE-09.md: salah satu dari 1, 2, 3, 5, 7 */
  daysBefore: number;
  isEnabled: boolean;
  alertOnPriceHike: boolean;
  /** be-spec/BE-04.md: opsional; BE lama mengabaikannya. */
  alertOnInactivity?: boolean;
  sendEReceipt?: boolean;
}

export interface UpcomingPreviewItemDTO {
  mandateId: number;
  billerId: number;
  billerCode: string;
  billerName: string;
  billingCycleDay: number;
  estimatedAmount: string;
  bniFee: string;
  totalEstimated: string;
  priceHikeDetected: boolean;
  increasePercent: string;
  balanceSufficient: boolean;
}

export interface UpcomingPreviewDTO {
  preferences: NotificationPreferenceDTO;
  items: UpcomingPreviewItemDTO[];
}

export interface NotificationListParams {
  category?: NotificationCategory;
  isRead?: boolean;
  page?: number;
  limit?: number;
}

export const notificationsApi = {
  async list(params?: NotificationListParams): Promise<NotificationListResult> {
    const res = await apiClient.get<
      ApiPaginatedResponse<{ unreadCount: number; items: NotificationDTO[] }>
    >('/notifications', { params });
    return { unreadCount: res.data.data.unreadCount, items: res.data.data.items, meta: res.data.meta };
  },

  async markRead(notificationId: number): Promise<NotificationDTO> {
    const res = await apiClient.patch<ApiSuccessResponse<NotificationDTO>>(
      `/notifications/${notificationId}/read`
    );
    return res.data.data;
  },

  async markAllRead(category?: NotificationCategory): Promise<{ updatedCount: number; unreadCount: number }> {
    const res = await apiClient.patch<ApiSuccessResponse<{ updatedCount: number; unreadCount: number }>>(
      '/notifications/read-all',
      category ? { category } : {}
    );
    return res.data.data;
  },

  async getPreferences(): Promise<NotificationPreferenceDTO> {
    const res = await apiClient.get<ApiSuccessResponse<NotificationPreferenceDTO>>('/notifications/preferences');
    return res.data.data;
  },

  async updatePreferences(body: UpdatePreferencesRequest): Promise<NotificationPreferenceDTO> {
    const res = await apiClient.put<ApiSuccessResponse<NotificationPreferenceDTO>>('/notifications/preferences', body);
    return res.data.data;
  },

  async getUpcomingPreview(): Promise<UpcomingPreviewDTO> {
    const res = await apiClient.get<ApiSuccessResponse<UpcomingPreviewDTO>>('/notifications/upcoming-preview');
    return res.data.data;
  },
};
