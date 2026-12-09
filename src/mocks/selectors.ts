import Decimal from 'decimal.js';
import type { CustomerAccount } from '../api/accounts.api';
import type { CustomerBiller } from '../api/billers.api';
import type { NotificationDTO } from '../api/notifications.api';
import type { TransactionDTO } from '../api/transactions.api';
import type { MandateView } from '../data/types';
import { getNow } from '../utils/clock';
import { dueDateOf, monthKey, pad2, shiftMonth, toWib } from '../utils/date';
import { formatPercentChange, formatRp, percentIncrease } from '../utils/money';
import { mandateNumberOf } from '../features/subsync/history';
import {
  LOW_BALANCE,
  MAINTENANCE_BILLER,
  SECOND_ACCOUNT,
  store,
  type StoredMandate,
  type StoredTransaction,
} from './store';

const DAY = 86_400_000;
/** Mandat Netflix dipakai skenario priceHike & inactivity. */
const SCENARIO_BILLER = 'NETFLIX_STD';
const DIGITAL = new Set(['STREAMING', 'SAAS']);

export function money(n: string | number | Decimal): string {
  return new Decimal(n).toFixed(2);
}

export function paginate<T>(items: T[], page = 1, limit = 20) {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return { items: items.slice((page - 1) * limit, page * limit), meta: { page, limit, total, totalPages } };
}

export function accountsOf(userId: number): CustomerAccount[] {
  const own = store.state.accounts.filter((a) => a.userId === userId).map((a) => ({ ...a }));
  if (store.scenarios.secondAccount && userId === 1) own.push({ ...SECOND_ACCOUNT });
  if (store.scenarios.failedDebit && userId === 1 && own[0]) {
    // Selaras Figma M-16: debet gagal karena saldo kurang Rp1.900 dari tagihan pertama.
    const m = store.state.mandates.find((x) => x.userId === userId);
    const b = m && store.state.billers.find((x) => x.billerId === m.billerId);
    if (m && b) own[0].balance = money(new Decimal(m.lastDetectedAmount).plus(b.bniFee).minus(1900));
  }
  if (store.scenarios.lowBalance && own[0]) own[0].balance = LOW_BALANCE;
  return own.map(({ ...a }) => {
    const { userId: _u, ...rest } = a as CustomerAccount & { userId?: number };
    return rest;
  });
}

export function billersAll(): CustomerBiller[] {
  return store.scenarios.maintenanceBiller ? [...store.state.billers, MAINTENANCE_BILLER] : store.state.billers;
}

export function billerById(id: number): CustomerBiller | undefined {
  return billersAll().find((b) => b.billerId === id);
}

function inactiveDaysOf(m: StoredMandate, billerCode: string): number | null {
  const now = getNow().getTime();
  if (store.scenarios.inactivity && billerCode === SCENARIO_BILLER) return 50;
  return m.lastUsedAt ? Math.floor((now - new Date(m.lastUsedAt).getTime()) / DAY) : null;
}

export function mandateNumber(m: Pick<StoredMandate, 'mandateId' | 'createdAt'>): string {
  return mandateNumberOf({ ...m, mandateNumber: undefined });
}

export function viewMandate(m: StoredMandate): MandateView {
  const b = billerById(m.billerId)!;
  const principal = new Decimal(m.lastDetectedAmount);
  const days = inactiveDaysOf(m, b.billerCode);
  const hike =
    store.scenarios.priceHike &&
    b.billerCode === SCENARIO_BILLER &&
    m.status !== 'TERMINATED' &&
    !store.state.acknowledgedHikes.has(m.mandateId);

  const lastUsedAt =
    store.scenarios.inactivity && b.billerCode === SCENARIO_BILLER
      ? new Date(getNow().getTime() - 50 * DAY).toISOString()
      : m.lastUsedAt;

  return {
    mandateId: m.mandateId,
    accountId: m.accountId,
    billerId: b.billerId,
    billerCode: b.billerCode,
    billerName: b.displayName,
    category: b.category,
    billingNature: b.billingNature,
    customerRefNumber: m.customerRefNumber,
    billingCycleDay: m.billingCycleDay,
    isBiometricVerified: m.isBiometricVerified,
    status: m.status,
    lastDetectedAmount: money(principal),
    bniFee: b.bniFee,
    estimatedTotal: money(principal.plus(b.bniFee)),
    createdAt: m.createdAt,
    // Kontrak be-spec/BE-05.md, BE-06.md, BE-10.md.
    lastUsedAt,
    inactiveDays: days,
    isInactive: days !== null && days >= 45 && DIGITAL.has(b.category) && m.status !== 'TERMINATED',
    priceHike: hike
      ? { detected: true, previousAmount: '186000.00', currentAmount: '225000.00', increasePercent: percentIncrease('186000', '225000') }
      : null,
    mandateNumber: mandateNumber(m),
  };
}

export function mandatesOf(userId: number): StoredMandate[] {
  if (store.scenarios.hideMandates) return [];
  return store.state.mandates.filter((m) => m.userId === userId);
}

function toDto(t: StoredTransaction): TransactionDTO {
  const { userId: _u, ...dto } = t;
  return dto;
}

/** Transaksi pengguna: stored + hasil skenario `history` / `failedDebit`, terbaru dulu. */
export function transactionsOf(userId: number): TransactionDTO[] {
  const out: StoredTransaction[] = store.state.transactions.filter((t) => t.userId === userId);
  const mandates = mandatesOf(userId);

  if (store.scenarios.history) {
    const nowKey = (() => {
      const t = toWib(getNow());
      return monthKey(t.year, t.month);
    })();
    for (const m of mandates) {
      const b = billerById(m.billerId)!;
      const a = store.state.accounts.find((x) => x.accountId === m.accountId)!;
      for (let i = 1; i <= 6; i++) {
        const key = shiftMonth(nowKey, -i);
        // Jangan menggandakan debet seed di bulan yang sama (satu debet per mandat per bulan).
        const seeded = out.some((t) => t.mandateId === m.mandateId && t.status === 'SUCCESS' && (() => { const p = toWib(t.executedAt); return monthKey(p.year, p.month) === key; })());
        if (seeded) continue;
        const jitter = b.billingNature === 'DYNAMIC' ? (7 - i) * 11_350 : 0;
        const amount = new Decimal(m.lastDetectedAmount).minus(jitter);
        const fee = new Decimal(b.bniFee);
        out.push({
          userId,
          transactionId: 1000 + m.mandateId * 10 + i,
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
          totalDebited: money(amount.plus(fee)),
          status: 'SUCCESS',
          responseCode: '200',
          failureReason: null,
          retryCount: 0,
          idempotencyKey: `mock-hist-${m.mandateId}-${key}`,
          executedAt: new Date(`${dueDateOf(key, m.billingCycleDay)}T05:15:00+07:00`).toISOString(),
        });
      }
    }
  }

  if (store.scenarios.failedDebit && mandates[0]) {
    const m = mandates[0];
    const b = billerById(m.billerId)!;
    const a = store.state.accounts.find((x) => x.accountId === m.accountId)!;
    out.push({
      userId,
      transactionId: 2000 + m.mandateId,
      mandateId: m.mandateId,
      accountId: a.accountId,
      accountNumber: a.accountNumber,
      billerId: b.billerId,
      billerCode: b.billerCode,
      billerName: b.displayName,
      category: b.category,
      customerRefNumber: m.customerRefNumber,
      amount: m.lastDetectedAmount,
      feeAmount: b.bniFee,
      totalDebited: money(new Decimal(m.lastDetectedAmount).plus(b.bniFee)),
      status: 'FAILED',
      responseCode: '422',
      failureReason: 'Insufficient Balance',
      retryCount: 0,
      idempotencyKey: `mock-failed-${m.mandateId}`,
      executedAt: new Date(getNow().getTime() - 2 * DAY).toISOString(),
    });
  }

  return out.sort((a, b) => b.executedAt.localeCompare(a.executedAt)).map(toDto);
}

/** Notifikasi pengguna: stored + hasil skenario, terbaru dulu. */
export function notificationsOf(userId: number): NotificationDTO[] {
  const out: NotificationDTO[] = store.state.notifications.filter((n) => n.userId === userId).map((n) => ({ ...n }));
  const now = getNow();
  const mandates = mandatesOf(userId);
  const netflix = mandates.find((m) => billerById(m.billerId)?.billerCode === SCENARIO_BILLER);

  const gen = (id: number, category: NotificationDTO['category'], eventType: string, title: string, body: string, refType: string, refId: string, hoursAgo: number): NotificationDTO => {
    const createdAt = new Date(now.getTime() - hoursAgo * 3_600_000).toISOString();
    const isRead = store.state.readGenerated.has(id);
    return { notificationId: id, userId, adminId: null, category, eventType, title, body, referenceType: refType, referenceId: refId, metadata: null, channel: 'BOTH', deliveryStatus: 'SENT', isRead, readAt: isRead ? createdAt : null, createdAt };
  };

  if (store.scenarios.priceHike && netflix && !store.state.acknowledgedHikes.has(netflix.mandateId)) {
    out.push(gen(9001, 'SUBSCRIPTION', 'PRICE_HIKE_ALERT', 'Lonjakan tagihan: Netflix Standard', `Tarif Netflix Standard naik ${formatPercentChange('186000', '225000')} (${formatRp('186000')} → ${formatRp('225000')}). Cek rincian sebelum tanggal ${netflix.billingCycleDay}.`, 'MANDATE', String(netflix.mandateId), 3));
  }
  if (store.scenarios.inactivity && netflix) {
    out.push(gen(9002, 'SUBSCRIPTION', 'INACTIVITY_ALERT', 'Netflix Standard jarang dipakai', `Netflix jarang kamu buka dalam 50 hari terakhir. Jeda dulu untuk hemat ${formatRp('186000')}/bulan?`, 'MANDATE', String(netflix.mandateId), 30));
  }
  if (store.scenarios.failedDebit && mandates[0]) {
    out.push(gen(9003, 'TRANSACTION', 'DEBIT_FAILED', `Debet gagal: ${billerById(mandates[0].billerId)!.displayName}`, 'Saldo rekening tidak mencukupi sehingga debet dibatalkan.', 'TRANSACTION', String(2000 + mandates[0].mandateId), 48));
  }

  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
