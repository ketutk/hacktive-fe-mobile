/** Pabrik data uji. Nilai bawaan = data yang umum; test cukup menimpa field yang diujinya. */
import type { CustomerAccount } from '../api/accounts.api';
import type { CustomerProfile } from '../api/auth.api';
import type { CustomerBiller } from '../api/billers.api';
import type { NotificationDTO, NotificationListResult } from '../api/notifications.api';
import type { MandateDetailDTO, MandateDTO } from '../api/subscriptions.api';
import type { TransactionDTO } from '../api/transactions.api';

/** Rabu, 2 Des 2026 pukul 14.02 WIB. */
export const NOW = new Date('2026-12-02T07:02:00.000Z');

export const makeUser = (o: Partial<CustomerProfile> = {}): CustomerProfile => ({
  userId: 1,
  cifNumber: 'CIF991001',
  email: 'dimas.aditya@gmail.com',
  fullName: 'Dimas Aditya',
  phoneNumber: '081298765432',
  status: 'ACTIVE',
  ...o,
});

export const makeAccount = (o: Partial<CustomerAccount> = {}): CustomerAccount => ({
  accountId: 10,
  accountNumber: '0987654321',
  accountType: 'BNI TAPLUS MUDA',
  balance: '8500000.00',
  currency: 'IDR',
  status: 'ACTIVE',
  createdAt: '2026-08-01T00:00:00.000Z',
  ...o,
});

export const makeBiller = (o: Partial<CustomerBiller> = {}): CustomerBiller => ({
  billerId: 2,
  billerCode: 'NETFLIX_STD',
  displayName: 'Netflix Standard',
  category: 'STREAMING',
  billingNature: 'FIXED',
  fixedAmount: '186000.00',
  bniFee: '2000.00',
  merchantFee: '0.00',
  totalEstimated: '188000.00',
  regexValidator: null,
  logoUrl: null,
  status: 'ACTIVE',
  ...o,
});

export const makeMandate = (o: Partial<MandateDTO> = {}): MandateDTO => ({
  mandateId: 2,
  accountId: 10,
  billerId: 2,
  billerCode: 'NETFLIX_STD',
  billerName: 'Netflix Standard',
  category: 'STREAMING',
  billingNature: 'FIXED',
  customerRefNumber: 'dimas.aditya@gmail.com',
  billingCycleDay: 28,
  isBiometricVerified: true,
  status: 'ACTIVE',
  lastDetectedAmount: '186000.00',
  bniFee: '2000.00',
  estimatedTotal: '188000.00',
  createdAt: '2026-10-18T07:00:00.000Z',
  ...o,
});

export const makeRecentTx = (o: Partial<MandateDetailDTO['recentTransactions'][number]> = {}): MandateDetailDTO['recentTransactions'][number] => ({
  transactionId: 42,
  amount: '186000.00',
  feeAmount: '2000.00',
  totalDebited: '188000.00',
  status: 'SUCCESS',
  responseCode: '200',
  failureReason: null,
  retryCount: 0,
  idempotencyKey: 'key',
  executedAt: '2026-11-27T22:15:00.000Z',
  ...o,
});

export const makeMandateDetail = (o: Partial<MandateDetailDTO> = {}): MandateDetailDTO => ({
  ...makeMandate(),
  account: { accountId: 10, accountNumber: '0987654321', accountType: 'BNI TAPLUS MUDA', currency: 'IDR', status: 'ACTIVE' },
  biller: { billerId: 2, billerCode: 'NETFLIX_STD', displayName: 'Netflix Standard', category: 'STREAMING', billingNature: 'FIXED', fixedAmount: '186000.00', bniFee: '2000.00', status: 'ACTIVE' },
  recentTransactions: [],
  ...o,
});

export const makeTransaction = (o: Partial<TransactionDTO> = {}): TransactionDTO => ({
  ...makeRecentTx(),
  mandateId: 2,
  accountId: 10,
  accountNumber: '0987654321',
  billerId: 2,
  billerCode: 'NETFLIX_STD',
  billerName: 'Netflix Standard',
  category: 'STREAMING',
  customerRefNumber: 'dimas.aditya@gmail.com',
  ...o,
});

export const makeNotification = (o: Partial<NotificationDTO> = {}): NotificationDTO => ({
  notificationId: 1,
  userId: 1,
  adminId: null,
  category: 'SUBSCRIPTION',
  eventType: 'MANDATE_REMINDER',
  title: 'Pengingat',
  body: 'Isi',
  referenceType: 'MANDATE',
  referenceId: '2',
  metadata: null,
  channel: 'BOTH',
  deliveryStatus: 'SENT',
  isRead: false,
  readAt: null,
  createdAt: '2026-12-02T02:00:00.000Z',
  ...o,
});

export const makeNotificationList = (items: NotificationDTO[], unreadCount = items.filter((n) => !n.isRead).length): NotificationListResult => ({
  unreadCount,
  items,
  meta: { page: 1, limit: 50, total: items.length, totalPages: 1 },
});
