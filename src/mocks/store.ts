/**
 * State mock in-memory (backlog F0-09, F0-11). Baseline meniru `hacktive-be-core/db/seeds/seed.ts`
 * (keputusan Q3: data demo mengikuti seed BE). State yang tidak muncul di seed (price hike,
 * maintenance, rekening kedua, saldo kurang, dsb.) diaktifkan lewat `scenarios` dari menu dev.
 * State direset saat aplikasi di-restart.
 */
import type { CustomerAccount } from '../api/accounts.api';
import type { CustomerProfile } from '../api/auth.api';
import type { CustomerBiller } from '../api/billers.api';
import { ApiError } from '../api/errors';
import { notifySessionExpired } from '../api/session';
import type { NotificationDTO, NotificationPreferenceDTO } from '../api/notifications.api';
import type { MandateStatus } from '../api/subscriptions.api';
import type { TransactionDTO } from '../api/transactions.api';
import type { ManualReminderDTO } from '../api/subscriptions.api';
import { tokenStorage } from '../services/token-storage';
import { getNow } from '../utils/clock';
import { enableMapSet } from 'immer';
import { createStore } from 'zustand/vanilla';
import { immer } from 'zustand/middleware/immer';

// `readGenerated` / `acknowledgedHikes` adalah Set → immer butuh plugin Map/Set.
enableMapSet();

export interface MockUser extends CustomerProfile {
  password: string;
}

export interface StoredAccount extends CustomerAccount {
  userId: number;
}

export interface StoredMandate {
  mandateId: number;
  userId: number;
  accountId: number;
  billerId: number;
  customerRefNumber: string;
  billingCycleDay: number;
  biometricToken: string;
  isBiometricVerified: boolean;
  status: MandateStatus;
  lastDetectedAmount: string;
  createdAt: string;
}

export interface StoredTransaction extends TransactionDTO {
  userId: number;
}

export type ScenarioKey =
  | 'priceHike'
  | 'failedDebit'
  | 'history'
  | 'secondAccount'
  | 'lowBalance'
  | 'maintenanceBiller'
  | 'hideMandates'
  | 'billerTimeout'
  | 'duplicate'
  | 'biometricFail'
  | 'offline'
  | 'sessionExpired';

export const SCENARIO_LABELS: Record<ScenarioKey, { label: string; hint: string }> = {
  priceHike: { label: 'Tarif naik', hint: 'Netflix naik 21,0% (Rp186.000 → Rp225.000)' },
  failedDebit: { label: 'Debet gagal', hint: 'Satu transaksi gagal: saldo tidak cukup' },
  history: { label: 'Riwayat 6 bulan', hint: 'Transaksi sukses tiap bulan per mandat' },
  secondAccount: { label: 'Rekening kedua', hint: 'Dimas punya rekening BNI Taplus kedua' },
  lowBalance: { label: 'Saldo kurang', hint: 'Saldo rekening utama jadi Rp1.200.000' },
  maintenanceBiller: { label: 'Biller perbaikan', hint: 'Vidio Platinum berstatus MAINTENANCE' },
  hideMandates: { label: 'Nasabah baru', hint: 'Sembunyikan semua mandat (empty state)' },
  billerTimeout: { label: 'Biller timeout', hint: 'Inquiry & registrasi gagal PARTNER_TIMEOUT' },
  duplicate: { label: 'Langganan duplikat', hint: 'Registrasi gagal MANDATE_ALREADY_EXISTS' },
  biometricFail: { label: 'Biometrik gagal', hint: 'Face ID simulasi tidak dikenali (unlock, daftar kunci, verifikasi mandat)' },
  offline: { label: 'Koneksi putus', hint: 'Semua permintaan gagal NETWORK_ERROR' },
  sessionExpired: { label: 'Sesi berakhir', hint: 'Permintaan berikutnya ditolak 401 → sheet "Sesi berakhir" (sekali pakai)' },
};

export interface MockState {
  users: MockUser[];
  accounts: StoredAccount[];
  billers: CustomerBiller[];
  mandates: StoredMandate[];
  transactions: StoredTransaction[];
  notifications: NotificationDTO[];
  preferences: NotificationPreferenceDTO[];
  /** Id notifikasi hasil skenario yang sudah dibaca. */
  readGenerated: Set<number>;
  /** Mandat yang price hike-nya sudah disetujui ("Tetap Lanjutkan"). */
  acknowledgedHikes: Set<number>;
  /** be-spec/BE-13.md */
  manualReminders: Array<ManualReminderDTO & { userId: number }>;
  seq: { mandate: number; transaction: number; notification: number };
}

const DAY = 86_400_000;

function money(n: string | number): string {
  return Number(n).toFixed(2);
}

function biller(
  billerId: number,
  billerCode: string,
  displayName: string,
  category: CustomerBiller['category'],
  billingNature: CustomerBiller['billingNature'],
  fixed: number,
  bniFee: number,
  merchantFee: number,
  regexValidator: string,
  status: CustomerBiller['status'] = 'ACTIVE'
): CustomerBiller {
  return {
    billerId,
    billerCode,
    displayName,
    category,
    billingNature,
    fixedAmount: money(fixed),
    bniFee: money(bniFee),
    merchantFee: money(merchantFee),
    totalEstimated: money(fixed + bniFee),
    regexValidator,
    logoUrl: null,
    status,
  };
}

/** Tanda tangan palsu untuk jalur "Pakai PIN wondr" di mode mock (BE-HANDOFF §B1: BE asli tidak mendukung PIN). */
export const MOCK_PIN_SIGNATURE = 'mock-pin';

const EMAIL_REGEX = '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$';

/** Biller tambahan untuk skenario `maintenanceBiller` (tidak ada di seed BE). */
export const MAINTENANCE_BILLER = biller(5, 'VIDIO_PLAT', 'Vidio Platinum', 'STREAMING', 'FIXED', 39000, 1500, 0, EMAIL_REGEX, 'MAINTENANCE');

/** Rekening tambahan untuk skenario `secondAccount` (tidak ada di seed BE). */
export const SECOND_ACCOUNT: StoredAccount = {
  accountId: 3,
  userId: 1,
  accountNumber: '0987650012',
  accountType: 'BNI TAPLUS',
  balance: money(4_200_000),
  currency: 'IDR',
  status: 'ACTIVE',
  createdAt: '2026-01-15T03:00:00.000Z',
};

export const LOW_BALANCE = money(1_200_000);

export function createSeedState(now: Date = getNow()): MockState {
  const ago = (days: number) => new Date(now.getTime() - days * DAY).toISOString();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();

  const users: MockUser[] = [
    { userId: 1, cifNumber: 'CIF991001', email: 'dimas.aditya@gmail.com', fullName: 'Dimas Aditya', phoneNumber: '081298765432', status: 'ACTIVE', password: 'Password123!' },
    { userId: 2, cifNumber: 'CIF991002', email: 'ratna.sari@gmail.com', fullName: 'Ratna Sari', phoneNumber: '081387654321', status: 'ACTIVE', password: 'Password123!' },
  ];

  const accounts: StoredAccount[] = [
    { accountId: 1, userId: 1, accountNumber: '0987654321', accountType: 'BNI TAPLUS MUDA', balance: money(8_500_000), currency: 'IDR', status: 'ACTIVE', createdAt: ago(120) },
    { accountId: 2, userId: 2, accountNumber: '0123456789', accountType: 'BNI TAPLUS BISNIS', balance: money(18_250_000), currency: 'IDR', status: 'ACTIVE', createdAt: ago(120) },
  ];

  const billers: CustomerBiller[] = [
    biller(1, 'SPOTIFY_PREM', 'Spotify Premium', 'STREAMING', 'FIXED', 54990, 1500, 0, EMAIL_REGEX),
    biller(2, 'NETFLIX_STD', 'Netflix Standard', 'STREAMING', 'FIXED', 186000, 2000, 0, EMAIL_REGEX),
    biller(3, 'PLN_POST', 'PLN Pascabayar', 'UTILITIES', 'DYNAMIC', 0, 2500, 1000, '^[0-9]{11,12}$'),
    biller(4, 'TELKOM_INDI', 'Indihome Fiber', 'TELCO', 'DYNAMIC', 0, 2500, 1500, '^[0-9]{12}$'),
  ];

  const mandates: StoredMandate[] = [
    { mandateId: 1, userId: 1, accountId: 1, billerId: 1, customerRefNumber: 'dimas.aditya@gmail.com', billingCycleDay: 25, biometricToken: 'a'.repeat(64), isBiometricVerified: true, status: 'ACTIVE', lastDetectedAmount: money(54990), createdAt: ago(60) },
    { mandateId: 2, userId: 1, accountId: 1, billerId: 2, customerRefNumber: 'dimas.aditya@gmail.com', billingCycleDay: 28, biometricToken: 'b'.repeat(64), isBiometricVerified: true, status: 'ACTIVE', lastDetectedAmount: money(186000), createdAt: ago(45) },
    { mandateId: 3, userId: 2, accountId: 2, billerId: 3, customerRefNumber: '512345678901', billingCycleDay: 20, biometricToken: 'c'.repeat(64), isBiometricVerified: true, status: 'ACTIVE', lastDetectedAmount: money(1_850_000), createdAt: ago(90) },
  ];

  const tx = (id: number, m: StoredMandate, status: TransactionDTO['status'], amount: number, fee: number, code: string, failure: string | null, retry: number, key: string, executedAt: string): StoredTransaction => {
    const b = billers.find((x) => x.billerId === m.billerId)!;
    const a = accounts.find((x) => x.accountId === m.accountId)!;
    return {
      userId: m.userId,
      transactionId: id,
      mandateId: m.mandateId,
      accountId: a.accountId,
      accountNumber: a.accountNumber,
      billerId: b.billerId,
      billerCode: b.billerCode,
      billerName: b.displayName,
      category: b.category,
      customerRefNumber: m.customerRefNumber,
      amount: money(amount),
      feeAmount: money(fee),
      totalDebited: money(amount + fee),
      status,
      responseCode: code,
      failureReason: failure,
      retryCount: retry,
      idempotencyKey: key,
      executedAt,
    };
  };

  const transactions: StoredTransaction[] = [
    tx(1, mandates[0], 'SUCCESS', 54990, 1500, '200', null, 0, 'seed-subsync-m1-2026-11', ago(7)),
    tx(2, mandates[2], 'RETRY_QUEUE', 1_850_000, 2500, '504', 'Partner Direct API Gateway Timeout', 1, 'seed-subsync-m3-2026-11', ago(1)),
  ];

  const notif = (id: number, userId: number, category: NotificationDTO['category'], eventType: string, title: string, body: string, createdAt: string, isRead: boolean, refType: string | null, refId: string | null, channel: NotificationDTO['channel'] = 'BOTH'): NotificationDTO => ({
    notificationId: id,
    userId,
    adminId: null,
    category,
    eventType,
    title,
    body,
    referenceType: refType,
    referenceId: refId,
    metadata: null,
    channel,
    deliveryStatus: 'SENT',
    isRead,
    readAt: isRead ? createdAt : null,
    createdAt,
  });

  const notifications: NotificationDTO[] = [
    notif(1, 1, 'SUBSCRIPTION', 'MANDATE_REMINDER', 'Pengingat debet: Netflix Standard', 'Netflix Standard (Rp186.000) akan didebet tanggal 28. Saldo kamu mencukupi.', hoursAgo(5), false, 'MANDATE', '2'),
    notif(2, 1, 'TRANSACTION', 'DEBIT_SUCCESS', 'Debet berhasil: Spotify Premium', 'Spotify Premium Rp56.490 (termasuk biaya admin Rp1.500) berhasil didebet dari rekening BNI Taplus Muda •••4321.', ago(7), true, 'TRANSACTION', '1'),
    notif(3, 2, 'SUBSCRIPTION', 'MANDATE_REMINDER', 'Pengingat debet: PLN Pascabayar', 'Tagihan PLN Pascabayar jatuh tempo tanggal 20. Saldo kamu mencukupi.', hoursAgo(20), false, 'MANDATE', '3'),
    notif(4, 2, 'TRANSACTION', 'DEBIT_FAILED', 'Pembayaran PLN tertunda', 'Penagihan PLN Pascabayar gagal karena gangguan mitra dan akan dicoba ulang.', ago(1), true, 'TRANSACTION', '2'),
  ];

  const preferences: NotificationPreferenceDTO[] = [
    { prefId: 1, userId: 1, daysBefore: 3, isEnabled: true, alertOnPriceHike: true, updatedAt: ago(30) },
    { prefId: 2, userId: 2, daysBefore: 2, isEnabled: true, alertOnPriceHike: true, updatedAt: ago(30) },
  ];

  return {
    users,
    accounts,
    billers,
    mandates,
    transactions,
    notifications,
    preferences,
    readGenerated: new Set(),
    acknowledgedHikes: new Set(),
    manualReminders: [],
    seq: { mandate: 4, transaction: 100, notification: 100 },
  };
}

const defaultScenarios = (): Record<ScenarioKey, boolean> => ({
  priceHike: false,
  failedDebit: false,
  history: false,
  secondAccount: false,
  lowBalance: false,
  maintenanceBiller: false,
  hideMandates: false,
  billerTimeout: false,
  duplicate: false,
  biometricFail: false,
  offline: false,
  sessionExpired: false,
});

export interface MockStore {
  state: MockState;
  scenarios: Record<ScenarioKey, boolean>;
  activeUserId: number | null;
  /** Pengali latency simulasi; 0 = tanpa jeda (untuk uji otomatis). */
  latencyScale: number;
  /**
   * Naik setiap scenario/persona/reset berubah (titik `emit()` lama). `subscribeMock` hanya
   * berbunyi saat nilai ini berubah, sehingga mutasi data rutin (mis. tandai dibaca) tidak
   * memicu `invalidateQueries()` global di `useMockQuerySync`.
   */
  rev: number;
}

/**
 * Store mock (Zustand vanilla + immer). Semua penulisan wajib lewat `setState`/`mutateState`:
 * immer membekukan state, jadi mutasi langsung pada objek hasil `getState()` akan melempar
 * `TypeError` (strict mode).
 */
export const mockStore = createStore<MockStore>()(
  immer(() => ({
    state: createSeedState(),
    scenarios: defaultScenarios(),
    activeUserId: null,
    latencyScale: 1,
    rev: 0,
  }))
);

/**
 * Fasad baca-saja untuk kode lama (`store.state…`, `store.scenarios…`). Tidak punya setter:
 * menulis lewat fasad ini adalah error TS, dan objek di dalamnya beku saat runtime.
 */
export const store = {
  get state(): MockState {
    return mockStore.getState().state;
  },
  get scenarios(): Readonly<Record<ScenarioKey, boolean>> {
    return mockStore.getState().scenarios;
  },
  get activeUserId(): number | null {
    return mockStore.getState().activeUserId;
  },
  get latencyScale(): number {
    return mockStore.getState().latencyScale;
  },
};

/**
 * Jalankan mutasi domain pada draft immer dari `state`. Nilai kembalian recipe diteruskan ke
 * pemanggil — jangan kembalikan objek draft (proxy-nya dicabut setelah produce); kembalikan
 * primitif (id, flag) lalu baca ulang dari `store.state`.
 */
export function mutateState<T = void>(recipe: (draft: MockState) => T): T {
  let result!: T;
  mockStore.setState((s) => {
    result = recipe(s.state);
  });
  return result;
}

/** Untuk menu dev & `useMockQuerySync`: dipanggil setiap scenario/persona/reset berubah. */
export function subscribeMock(fn: () => void): () => void {
  return mockStore.subscribe((next, prev) => {
    if (next.rev !== prev.rev) fn();
  });
}

function emit(): void {
  mockStore.setState((s) => {
    s.rev += 1;
  });
}

export function setScenario(key: ScenarioKey, on: boolean): void {
  mockStore.setState((s) => {
    s.scenarios[key] = on;
    s.rev += 1;
  });
}

export function setActiveUser(userId: number | null): void {
  mockStore.setState((s) => {
    s.activeUserId = userId;
    s.rev += 1;
  });
}

/** Pengali latency simulasi; 0 = tanpa jeda (untuk uji otomatis). */
export function setLatencyScale(scale: number): void {
  mockStore.setState({ latencyScale: scale });
}

export function resetMock(): void {
  mockStore.setState((s) => {
    s.state = createSeedState();
    s.scenarios = defaultScenarios();
    s.rev += 1;
  });
}

export async function delay(ms: number): Promise<void> {
  const { scenarios, latencyScale } = mockStore.getState();
  if (scenarios.offline) {
    await new Promise((resolve) => setTimeout(resolve, 400 * latencyScale));
    throw new ApiError(0, 'NETWORK_ERROR', 'Unable to reach wondr SubSync server.');
  }
  const t = ms * latencyScale;
  if (t > 0) await new Promise((resolve) => setTimeout(resolve, t));
}

/** Format token mock: `mock-access-<userId>`; dipakai untuk memulihkan sesi setelah restart. */
export function mockTokens(userId: number): { accessToken: string; refreshToken: string } {
  return { accessToken: `mock-access-${userId}`, refreshToken: `mock-refresh-${userId}` };
}

/** Pengguna aktif (persona dev menu / hasil login / dipulihkan dari token tersimpan). */
export async function requireUser(): Promise<MockUser> {
  if (store.scenarios.offline) throw new ApiError(0, 'NETWORK_ERROR', 'Unable to reach wondr SubSync server.');
  let id = store.activeUserId;
  if (id === null) {
    const token = (await tokenStorage.getAccessToken()) ?? '';
    const m = /^mock-access-(\d+)$/.exec(token);
    if (m) id = Number(m[1]);
  }
  if (store.scenarios.sessionExpired) {
    // Sekali pakai: meniru access & refresh token yang sudah mati.
    mockStore.setState((s) => {
      s.scenarios.sessionExpired = false;
      s.activeUserId = null;
    });
    await tokenStorage.clearSession();
    emit();
    notifySessionExpired();
    throw new ApiError(401, 'UNAUTHORIZED', 'Sesi tidak ditemukan. Silakan masuk lagi.');
  }
  const user = store.state.users.find((u) => u.userId === id);
  if (!user) throw new ApiError(401, 'UNAUTHORIZED', 'Sesi tidak ditemukan. Silakan masuk lagi.');
  // Diam (tanpa `rev`), seperti sebelumnya; lewati bila tidak berubah agar tidak membangunkan subscriber.
  if (store.activeUserId !== user.userId) mockStore.setState({ activeUserId: user.userId });
  return { ...user };
}
