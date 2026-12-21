/**
 * Implementasi mock semua repository. Bentuk respons & kode error meniru kontrak BE
 * (`.integrations/mobile/*`). Latency disimulasikan lewat `delay()`.
 */
import Decimal from 'decimal.js';
import { ApiError } from '../api/errors';
import type { MandateStatus } from '../api/subscriptions.api';
import type { TransactionReceiptDTO } from '../api/transactions.api';
import type {
  AccountsRepo,
  AuthRepo,
  BillersRepo,
  CalendarView,
  MandateDetailView,
  NotificationsRepo,
  PaymentStatus,
  Repos,
  SubscriptionsRepo,
  TransactionsRepo,
} from '../data/types';
import { getNow } from '../utils/clock';
import { dueDateOf, monthKey, shiftMonth, toWib } from '../utils/date';
import { REMINDER_DAYS } from '../utils/reminder';
import { percentIncrease } from '../utils/money';
import {
  accountsOf,
  billerById,
  billersAll,
  mandatesOf,
  money,
  notificationsOf,
  paginate,
  transactionsOf,
  viewMandate,
} from './selectors';
import { MOCK_PIN_SIGNATURE, delay, mockTokens, mutateState, requireUser, setActiveUser, store, type MockState, type StoredMandate } from './store';

const DYNAMIC_AMOUNT: Record<string, string> = { PLN_POST: '1850000.00', TELKOM_INDI: '425000.00' };
const HIKE_CURRENT = '225000.00';

function dynamicAmount(billerCode: string): string {
  return DYNAMIC_AMOUNT[billerCode] ?? '500000.00';
}

function matchesRef(regex: string | null, ref: string): boolean {
  if (!regex) return true;
  try {
    return new RegExp(regex).test(ref);
  } catch {
    return true;
  }
}

/** Mandat tersimpan (beku) berdasarkan id — dibaca ulang setelah `mutateState`. */
function storedMandate(id: number): StoredMandate {
  return store.state.mandates.find((x) => x.mandateId === id)!;
}

/** Versi draft dari `storedMandate`, khusus di dalam recipe `mutateState`. */
function draftMandate(draft: MockState, id: number): StoredMandate {
  return draft.mandates.find((x) => x.mandateId === id)!;
}

async function ownMandate(id: number): Promise<StoredMandate> {
  const user = await requireUser();
  const m = store.state.mandates.find((x) => x.mandateId === id && x.userId === user.userId);
  if (!m) throw new ApiError(404, 'MANDATE_NOT_FOUND', 'Mandat tidak ditemukan');
  return m;
}

const auth: AuthRepo = {
  async login(body) {
    await delay(600);
    const user = store.state.users.find((u) => u.email.toLowerCase() === body.email.trim().toLowerCase());
    if (!user || user.password !== body.password) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email atau password salah');
    }
    if (user.status === 'SUSPENDED') throw new ApiError(403, 'ACCOUNT_SUSPENDED', 'Akun ditangguhkan');
    setActiveUser(user.userId);
    const { password: _p, ...profile } = user;
    return { ...mockTokens(user.userId), expiresInSeconds: 900, actorType: 'CUSTOMER', user: profile };
  },

  async getMe() {
    await delay(200);
    const { password: _p, ...profile } = await requireUser();
    return { actorType: 'CUSTOMER', user: profile };
  },

  async logout() {
    await delay(200);
    setActiveUser(null);
    return { revoked: true };
  },
};

const accounts: AccountsRepo = {
  async list(status) {
    await delay(300);
    const user = await requireUser();
    return accountsOf(user.userId).filter((a) => !status || a.status === status);
  },

  async getById(accountId) {
    await delay(200);
    const user = await requireUser();
    const a = accountsOf(user.userId).find((x) => x.accountId === accountId);
    if (!a) throw new ApiError(404, 'ACCOUNT_NOT_FOUND', 'Rekening tidak ditemukan');
    return a;
  },
};

const billers: BillersRepo = {
  async list(params) {
    await delay(300);
    await requireUser();
    const status = params?.status ?? 'ACTIVE';
    const q = params?.search?.trim().toLowerCase();
    const items = billersAll().filter(
      (b) =>
        b.status === status &&
        (!params?.category || b.category === params.category) &&
        (!q || b.displayName.toLowerCase().includes(q) || b.billerCode.toLowerCase().includes(q))
    );
    return paginate(items, params?.page, params?.limit);
  },

  async getById(billerId) {
    await delay(200);
    await requireUser();
    const b = billerById(billerId);
    if (!b) throw new ApiError(404, 'BILLER_NOT_FOUND', 'Biller tidak ditemukan');
    return b;
  },

  async inquiry(billerId, customerRefNumber) {
    await delay(1200);
    const user = await requireUser();
    const b = billerById(billerId);
    if (!b) throw new ApiError(404, 'BILLER_NOT_FOUND', 'Biller tidak ditemukan');
    if (b.status === 'MAINTENANCE') throw new ApiError(503, 'BILLER_IN_MAINTENANCE', 'Layanan sedang dalam perbaikan. Coba lagi nanti.');
    if (store.scenarios.billerTimeout) throw new ApiError(503, 'PARTNER_TIMEOUT', 'Mitra tidak merespons. Coba lagi sebentar.');
    const ref = customerRefNumber.trim();
    if (!matchesRef(b.regexValidator, ref)) throw new ApiError(400, 'INVALID_CUSTOMER_REF', 'Format ID pelanggan tidak sesuai');
    if (/^0+$/.test(ref)) throw new ApiError(404, 'CUSTOMER_NOT_FOUND', 'ID pelanggan tidak terdaftar');
    const amount = b.billingNature === 'FIXED' ? b.fixedAmount : dynamicAmount(b.billerCode);
    return {
      billerId: b.billerId,
      billerCode: b.billerCode,
      customerRefNumber: ref,
      billingNature: b.billingNature,
      amount,
      bniFee: b.bniFee,
      totalPayable: money(new Decimal(amount).plus(b.bniFee)),
      currency: 'IDR',
      customerName: user.fullName.toUpperCase(),
      // be-spec/BE-12.md: kolom DEFAULT_BILLING_DAY (FIXED) / jawaban mitra (DYNAMIC); lainnya null.
      billingCycleDay: INQUIRY_BILLING_DAY[b.billerCode] ?? null,
    };
  },
};

const INQUIRY_BILLING_DAY: Record<string, number> = { SPOTIFY_PREM: 25, NETFLIX_STD: 28, PLN_POST: 20, TELKOM_INDI: 15 };

function hikeApplies(m: StoredMandate): boolean {
  return viewMandate(m).priceHike?.detected === true;
}

const subscriptions: SubscriptionsRepo = {
  async register(body) {
    await delay(900);
    const user = await requireUser();
    const b = billerById(body.billerId);
    if (!b) throw new ApiError(404, 'BILLER_NOT_FOUND', 'Biller tidak ditemukan');
    if (b.status === 'MAINTENANCE') throw new ApiError(503, 'BILLER_IN_MAINTENANCE', 'Layanan sedang dalam perbaikan. Coba lagi nanti.');
    if (store.scenarios.billerTimeout) throw new ApiError(503, 'PARTNER_TIMEOUT', 'Mitra tidak merespons. Coba lagi sebentar.');
    if (store.scenarios.biometricFail && body.biometricAuth.signature !== MOCK_PIN_SIGNATURE) throw new ApiError(401, 'INVALID_BIOMETRIC_SIGNATURE', 'Verifikasi biometrik gagal');
    const account = accountsOf(user.userId).find((a) => a.accountId === body.accountId && a.status === 'ACTIVE');
    if (!account) throw new ApiError(404, 'ACCOUNT_NOT_FOUND', 'Rekening tidak ditemukan atau tidak aktif');
    const ref = body.customerRefNumber.trim();
    if (!matchesRef(b.regexValidator, ref)) throw new ApiError(400, 'INVALID_CUSTOMER_REF', 'Format ID pelanggan tidak sesuai');

    const existing = store.state.mandates.find((m) => m.userId === user.userId && m.billerId === b.billerId && m.customerRefNumber === ref);
    if (store.scenarios.duplicate || (existing && existing.status !== 'TERMINATED')) {
      throw new ApiError(409, 'MANDATE_ALREADY_EXISTS', 'Langganan ini sudah terdaftar');
    }

    const amount = b.billingNature === 'FIXED' ? b.fixedAmount : dynamicAmount(b.billerCode);
    if (existing) {
      // Daftar ulang mandat TERMINATED dengan konsen biometrik baru.
      mutateState((d) => {
        Object.assign(draftMandate(d, existing.mandateId), { status: 'ACTIVE', accountId: account.accountId, billingCycleDay: body.billingCycleDay, lastDetectedAmount: amount, isBiometricVerified: true });
      });
      return viewMandate(storedMandate(existing.mandateId));
    }
    const mandateId = mutateState((d) => d.seq.mandate++);
    const mandate: StoredMandate = {
      mandateId,
      userId: user.userId,
      accountId: account.accountId,
      billerId: b.billerId,
      customerRefNumber: ref,
      billingCycleDay: body.billingCycleDay,
      biometricToken: 'f'.repeat(64),
      isBiometricVerified: true,
      status: 'ACTIVE',
      lastDetectedAmount: amount,
      createdAt: getNow().toISOString(),
    };
    mutateState((d) => {
      d.mandates.push(mandate);
    });
    return viewMandate(storedMandate(mandateId));
  },

  async list(params) {
    await delay(350);
    const user = await requireUser();
    return mandatesOf(user.userId)
      .map(viewMandate)
      .filter((m) => (!params?.status || m.status === params.status) && (!params?.category || m.category === params.category))
      .sort((a, b) => a.billingCycleDay - b.billingCycleDay);
  },

  async getCalendar(month) {
    await delay(400);
    const user = await requireUser();
    const t = toWib(getNow());
    const key = month ?? monthKey(t.year, t.month);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(key)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Request validation failed', [{ field: 'month', reason: 'month must be YYYY-MM' }]);
    }

    const txs = transactionsOf(user.userId).filter((x) => {
      const p = toWib(x.executedAt);
      return monthKey(p.year, p.month) === key;
    });

    let withFees = new Decimal(0);
    let commitment = new Decimal(0);
    let fees = new Decimal(0);
    let previous = new Decimal(0);
    let paid = new Decimal(0);
    let upcoming = new Decimal(0);
    let activeCount = 0;

    const items: CalendarView['items'] = mandatesOf(user.userId)
      .filter((m) => m.status !== 'TERMINATED')
      .map((m) => {
        const v = viewMandate(m);
        const hike = hikeApplies(m);
        const principal = new Decimal(hike ? HIKE_CURRENT : v.lastDetectedAmount);
        const tx = txs.find((x) => x.mandateId === m.mandateId);
        const paymentStatus: PaymentStatus = tx
          ? tx.status === 'SUCCESS'
            ? 'PAID'
            : tx.status === 'FAILED'
              ? 'FAILED'
              : tx.status === 'RETRY_QUEUE'
                ? 'RETRY_QUEUE'
                : 'UPCOMING'
          : m.status === 'PAUSED'
            ? 'PAUSED'
            : 'UPCOMING';
        const total = principal.plus(v.bniFee);

        // Rumus be-spec/BE-08.md: total estimasi & sisa tagihan hanya ACTIVE; yang sudah dibayar ikut terhitung walau kini dijeda.
        if (paymentStatus === 'PAID') paid = paid.plus(tx!.totalDebited);
        if (m.status === 'ACTIVE') {
          activeCount += 1;
          commitment = commitment.plus(principal);
          fees = fees.plus(v.bniFee);
          withFees = withFees.plus(total);
          if (paymentStatus !== 'PAID') upcoming = upcoming.plus(total);
        }

        return {
          mandateId: m.mandateId,
          billerId: v.billerId,
          billerCode: v.billerCode,
          displayName: v.billerName,
          category: v.category,
          billingNature: v.billingNature,
          billingCycleDay: m.billingCycleDay,
          effectiveDueDate: dueDateOf(key, m.billingCycleDay),
          estimatedAmount: money(principal),
          bniFee: v.bniFee,
          estimatedTotal: money(total),
          status: m.status,
          paymentStatus,
          transactionId: tx?.transactionId ?? null,
          priceHike: v.priceHike,
        };
      })
      .sort((a, b) => a.effectiveDueDate.localeCompare(b.effectiveDueDate));

    // previousMonthTotal: debet SUCCESS bulan sebelumnya (WIB), semua mandat.
    const prevKey = shiftMonth(key, -1);
    for (const x of transactionsOf(user.userId)) {
      const p = toWib(x.executedAt);
      if (x.status === 'SUCCESS' && monthKey(p.year, p.month) === prevKey) previous = previous.plus(x.totalDebited);
    }

    // fundingSummary: rekening ACTIVE yang dipakai paling banyak mandat ACTIVE (seri → accountId terkecil).
    const activeAccounts = accountsOf(user.userId)
      .filter((a) => a.status === 'ACTIVE')
      .sort((a, b) => a.accountId - b.accountId);
    const usage = (accountId: number) => mandatesOf(user.userId).filter((m) => m.status === 'ACTIVE' && m.accountId === accountId).length;
    const primary = activeAccounts.reduce<(typeof activeAccounts)[number] | undefined>((best, a) => (!best || usage(a.accountId) > usage(best.accountId) ? a : best), undefined);
    const balance = primary ? new Decimal(primary.balance) : new Decimal(0);
    const denom = paid.plus(upcoming);
    return {
      month: key,
      currency: 'IDR',
      totalEstimatedCommitment: money(commitment),
      totalEstimatedFees: money(fees),
      totalEstimatedWithFees: money(withFees),
      activeCount,
      items,
      totalPaid: money(paid),
      totalUpcoming: money(upcoming),
      paidPercent: denom.isZero() ? 0 : paid.div(denom).times(100).round().toNumber(),
      previousMonthTotal: money(previous),
      deltaFromPreviousMonth: money(withFees.minus(previous)),
      fundingSummary: primary
        ? {
            accountId: primary.accountId,
            accountNumber: primary.accountNumber,
            accountType: primary.accountType,
            balance: primary.balance,
            isSufficient: balance.gte(upcoming),
            shortfall: money(Decimal.max(0, upcoming.minus(balance))),
          }
        : null,
    };
  },

  async getDetail(mandateId): Promise<MandateDetailView> {
    await delay(400);
    const m = await ownMandate(mandateId);
    const v = viewMandate(m);
    const b = billerById(m.billerId)!;
    const a = accountsOf(m.userId).find((x) => x.accountId === m.accountId)!;
    const txs = transactionsOf(m.userId).filter((x) => x.mandateId === mandateId);

    const byMonth = new Map<string, string>();
    [...txs].reverse().forEach((x) => {
      if (x.status !== 'SUCCESS') return;
      const p = toWib(x.executedAt);
      byMonth.set(monthKey(p.year, p.month), x.amount);
    });
    const nowKey = (() => {
      const p = toWib(getNow());
      return monthKey(p.year, p.month);
    })();
    const months = Array.from({ length: 6 }, (_, i) => shiftMonth(nowKey, i - 5));
    const history = months.filter((k) => byMonth.has(k)).map((k) => ({ month: k, amount: byMonth.get(k)! }));

    return {
      ...v,
      account: { accountId: a.accountId, accountNumber: a.accountNumber, accountType: a.accountType, currency: a.currency, status: a.status },
      biller: { billerId: b.billerId, billerCode: b.billerCode, displayName: b.displayName, category: b.category, billingNature: b.billingNature, fixedAmount: b.fixedAmount, bniFee: b.bniFee, status: b.status },
      recentTransactions: txs.slice(0, 10).map((x) => ({
        transactionId: x.transactionId,
        amount: x.amount,
        feeAmount: x.feeAmount,
        totalDebited: x.totalDebited,
        status: x.status,
        responseCode: x.responseCode,
        failureReason: x.failureReason,
        retryCount: x.retryCount,
        idempotencyKey: x.idempotencyKey,
        executedAt: x.executedAt,
      })),
      amountHistory: history,
    };
  },

  async updateStatus(mandateId, status: MandateStatus) {
    await delay(500);
    const m = await ownMandate(mandateId);
    if (m.status === 'TERMINATED') throw new ApiError(409, 'MANDATE_TERMINATED_IRREVERSIBLE', 'Mandat sudah dibatalkan permanen');
    if (m.status === status) throw new ApiError(409, 'INVALID_STATUS_TRANSITION', `Mandat sudah berstatus ${status}`);
    mutateState((d) => {
      draftMandate(d, m.mandateId).status = status;
    });
    return viewMandate(storedMandate(m.mandateId));
  },

  async acknowledgePriceHike(mandateId) {
    await delay(400);
    const m = await ownMandate(mandateId);
    // Error sesuai be-spec/BE-06.md.
    if (m.status === 'TERMINATED') throw new ApiError(409, 'MANDATE_TERMINATED_IRREVERSIBLE', 'Mandat sudah dibatalkan permanen');
    if (!hikeApplies(m)) throw new ApiError(409, 'PRICE_HIKE_NOT_ACTIVE', 'Tidak ada kenaikan tarif yang menunggu persetujuan');
    mutateState((d) => {
      d.acknowledgedHikes.add(m.mandateId);
      draftMandate(d, m.mandateId).lastDetectedAmount = HIKE_CURRENT;
    });
    return viewMandate(storedMandate(m.mandateId));
  },

  async createManualReminder(body) {
    await delay(500);
    const user = await requireUser();
    const b = billerById(body.billerId);
    if (!b) throw new ApiError(404, 'BILLER_NOT_FOUND', 'Biller tidak ditemukan');
    const ref = body.customerRefNumber.trim();
    if (!matchesRef(b.regexValidator, ref) || !Number.isInteger(body.dueDay) || body.dueDay < 1 || body.dueDay > 31) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Request validation failed');
    }
    if (mandatesOf(user.userId).some((m) => m.billerId === b.billerId && m.customerRefNumber === ref && m.status !== 'TERMINATED')) {
      throw new ApiError(409, 'MANDATE_ALREADY_EXISTS', 'Autodebet untuk ID pelanggan ini sudah ada');
    }
    const list = store.state.manualReminders;
    if (list.some((r) => r.userId === user.userId && r.billerId === b.billerId && r.customerRefNumber === ref && r.status === 'ACTIVE')) {
      throw new ApiError(409, 'MANUAL_REMINDER_ALREADY_EXISTS', 'Pengingat manual untuk tagihan ini sudah ada');
    }
    const dto = {
      reminderId: list.length + 1,
      billerId: b.billerId,
      billerCode: b.billerCode,
      billerName: b.displayName,
      category: b.category,
      customerRefNumber: ref,
      dueDay: body.dueDay,
      status: 'ACTIVE' as const,
      createdAt: getNow().toISOString(),
    };
    mutateState((d) => {
      d.manualReminders.push({ ...dto, userId: user.userId });
    });
    return dto;
  },
};

const notifications: NotificationsRepo = {
  async list(params) {
    await delay(300);
    const user = await requireUser();
    const all = notificationsOf(user.userId);
    const filtered = all.filter((n) => (!params?.category || n.category === params.category) && (params?.isRead === undefined || n.isRead === params.isRead));
    const { items, meta } = paginate(filtered, params?.page, params?.limit);
    return { unreadCount: all.filter((n) => !n.isRead).length, items, meta };
  },

  async markRead(notificationId) {
    await delay(150);
    const user = await requireUser();
    const found = notificationsOf(user.userId).find((n) => n.notificationId === notificationId);
    if (!found) throw new ApiError(404, 'NOTIFICATION_NOT_FOUND', 'Notifikasi tidak ditemukan');
    const readAt = getNow().toISOString();
    mutateState((d) => {
      const stored = d.notifications.find((n) => n.notificationId === notificationId);
      if (stored) Object.assign(stored, { isRead: true, readAt: stored.readAt ?? readAt });
      else d.readGenerated.add(notificationId);
    });
    return { ...found, isRead: true, readAt: found.readAt ?? readAt };
  },

  async markAllRead(category) {
    await delay(200);
    const user = await requireUser();
    const readAt = getNow().toISOString();
    const targets = notificationsOf(user.userId)
      .filter((n) => !n.isRead && (!category || n.category === category))
      .map((n) => n.notificationId);
    if (targets.length) {
      mutateState((d) => {
        for (const id of targets) {
          const stored = d.notifications.find((s) => s.notificationId === id);
          if (stored) Object.assign(stored, { isRead: true, readAt });
          else d.readGenerated.add(id);
        }
      });
    }
    const updated = targets.length;
    return { updatedCount: updated, unreadCount: notificationsOf(user.userId).filter((n) => !n.isRead).length };
  },

  async getPreferences() {
    await delay(200);
    const user = await requireUser();
    if (!store.state.preferences.some((p) => p.userId === user.userId)) {
      const updatedAt = getNow().toISOString();
      mutateState((d) => {
        d.preferences.push({ prefId: d.preferences.length + 1, userId: user.userId, daysBefore: 3, isEnabled: true, alertOnPriceHike: true, updatedAt });
      });
    }
    return { ...store.state.preferences.find((p) => p.userId === user.userId)! };
  },

  async updatePreferences(body) {
    await delay(400);
    const user = await requireUser();
    // be-spec/BE-09.md
    if (!REMINDER_DAYS.includes(body.daysBefore)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Request validation failed', [{ field: 'daysBefore', reason: 'daysBefore must be one of 1, 2, 3, 5, 7' }]);
    }
    const updatedAt = getNow().toISOString();
    mutateState((d) => {
      let pref = d.preferences.find((p) => p.userId === user.userId);
      if (!pref) {
        pref = { prefId: d.preferences.length + 1, userId: user.userId, daysBefore: 3, isEnabled: true, alertOnPriceHike: true, updatedAt: '' };
        d.preferences.push(pref);
      }
      Object.assign(pref, body, { updatedAt });
    });
    return { ...store.state.preferences.find((p) => p.userId === user.userId)! };
  },

  async getUpcomingPreview() {
    await delay(350);
    const user = await requireUser();
    const prefs = await notifications.getPreferences();
    const balance = new Decimal(accountsOf(user.userId)[0]?.balance ?? 0);
    const items = mandatesOf(user.userId)
      .filter((m) => m.status === 'ACTIVE')
      .map((m) => {
        const v = viewMandate(m);
        const hike = v.priceHike?.detected === true;
        const principal = new Decimal(hike ? HIKE_CURRENT : v.lastDetectedAmount);
        const total = principal.plus(v.bniFee);
        return {
          mandateId: m.mandateId,
          billerId: v.billerId,
          billerCode: v.billerCode,
          billerName: v.billerName,
          billingCycleDay: m.billingCycleDay,
          estimatedAmount: money(principal),
          bniFee: v.bniFee,
          totalEstimated: money(total),
          priceHikeDetected: hike,
          increasePercent: hike ? percentIncrease(v.lastDetectedAmount, HIKE_CURRENT) : '0.00',
          balanceSufficient: balance.gte(total),
        };
      });
    return { preferences: prefs, items };
  },

  // Mode mock tidak punya server push; cukup kembalikan bentuk DTO supaya alur FE sama.
  async registerDeviceToken(body) {
    await delay(150);
    const user = await requireUser();
    return { deviceTokenId: 1, userId: user.userId, deviceId: body.deviceId, expoPushToken: body.expoPushToken, platform: body.platform, deviceName: body.deviceName ?? null, isActive: true, lastUsedAt: getNow().toISOString() };
  },

  async deactivateDeviceToken(deviceTokenId) {
    await delay(150);
    const user = await requireUser();
    return { deviceTokenId, userId: user.userId, deviceId: '', expoPushToken: '', platform: 'ANDROID', deviceName: null, isActive: false, lastUsedAt: null };
  },
};

const transactions: TransactionsRepo = {
  async list(params) {
    await delay(350);
    const user = await requireUser();
    const from = params?.fromDate ? new Date(`${params.fromDate}T00:00:00.000+07:00`).getTime() : null;
    const to = params?.toDate ? new Date(`${params.toDate}T23:59:59.999+07:00`).getTime() : null;
    const items = transactionsOf(user.userId).filter((t) => {
      const ts = new Date(t.executedAt).getTime();
      return (
        (!params?.status || t.status === params.status) &&
        (!params?.mandateId || t.mandateId === params.mandateId) &&
        (from === null || ts >= from) &&
        (to === null || ts <= to)
      );
    });
    return paginate(items, params?.page, params?.limit);
  },

  async getReceipt(transactionId): Promise<TransactionReceiptDTO> {
    await delay(300);
    const user = await requireUser();
    const t = transactionsOf(user.userId).find((x) => x.transactionId === transactionId);
    if (!t) throw new ApiError(404, 'TRANSACTION_NOT_FOUND', 'Transaksi tidak ditemukan');
    const account = accountsOf(user.userId).find((a) => a.accountId === t.accountId);
    const mandate = store.state.mandates.find((m) => m.mandateId === t.mandateId);
    return { ...t, accountType: account?.accountType ?? null, currency: 'IDR', billingCycleDay: mandate?.billingCycleDay ?? null };
  },
};

export const mockRepos: Repos = { auth, accounts, billers, subscriptions, notifications, transactions };
