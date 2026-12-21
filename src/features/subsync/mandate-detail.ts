import { Decimal } from 'decimal.js';
import type { MandateDetailDTO, PriceHikeDTO } from '../../api/subscriptions.api';
import { diffDays, nextDueDate, toDateKey, toWib } from '../../utils/date';
import { isInsufficient } from './history';
import type { LowFundsAlert } from './derive';

export type RecentTx = MandateDetailDTO['recentTransactions'][number];

/** Keadaan turunan layar Detail Langganan (M-09/M-16). Murni: tanpa React, mudah diuji. */
export interface MandateDetailState {
  hike: PriceHikeDTO | null;
  /** Nominal tagihan tanpa biaya (nominal baru bila tarif naik). */
  amount: string;
  /** Nominal + biaya admin. */
  total: Decimal;
  /** Tanggal debet berikutnya (YYYY-MM-DD). */
  nextDue: string;
  /** Kata pertama nama biller, mis. "Netflix". */
  brand: string;
  active: boolean;
  /** Transaksi terbaru (bila ada). */
  last: RecentTx | undefined;
  /** M-16: transaksi terakhir gagal / antre ulang pada siklus berjalan. */
  failing: boolean;
  /** Saldo rekening sumber; `undefined` bila daftar rekening belum termuat. */
  balance: string | undefined;
  shortfall: Decimal;
  /** Gagal karena saldo kurang dan saldo masih kurang (BR-07: tidak dicoba ulang). */
  lowFunds: boolean;
  /** BR-09: RETRY_QUEUE dicoba ulang otomatis 05.30 WIB. */
  queued: boolean;
  /** PRD §5.3: pengingat saldo kurang sebelum debet, hanya di luar alur gagal. */
  upcomingLow: LowFundsAlert | undefined;
  /** Grafik riwayat nominal ditampilkan (≥2 titik dan nominal berubah / tagihan dinamis). */
  showChart: boolean;
}

export function deriveMandateDetail(
  m: MandateDetailDTO,
  now: Date,
  balanceOf: (accountId: number) => string | undefined,
  lowAlerts: readonly LowFundsAlert[],
): MandateDetailState {
  const hike = m.priceHike?.detected ? m.priceHike : null;
  const amount = hike ? hike.currentAmount : m.lastDetectedAmount;
  const total = new Decimal(amount).plus(m.bniFee);
  const nextDue = nextDueDate(m.billingCycleDay, now);
  const active = m.status === 'ACTIVE';

  const last = m.recentTransactions[0];
  // Hanya kegagalan pada siklus berjalan: belum ada tanggal tagih baru sejak transaksi gagal itu.
  const failing =
    active &&
    !!last &&
    (last.status === 'FAILED' || last.status === 'RETRY_QUEUE') &&
    diffDays(toDateKey(toWib(now)), nextDueDate(m.billingCycleDay, new Date(new Date(last.executedAt).getTime() + 86_400_000))) > 0;
  const balance = balanceOf(m.accountId);
  const shortfall = failing && balance !== undefined ? Decimal.max(0, total.minus(balance)) : new Decimal(0);
  const lowFunds = failing && !!last && isInsufficient(last) && shortfall.gt(0);
  // BR-09: hanya RETRY_QUEUE yang dicoba ulang: otomatis tiap pagi 05.30 WIB (cron BE 17 Des, #14), maks. 3 kali; Admin Ops tetap bisa memicu manual. BR-07: saldo kurang tidak dicoba ulang.
  const queued = failing && last?.status === 'RETRY_QUEUE';
  const upcomingLow = active && !failing ? lowAlerts.find((a) => a.mandateId === m.mandateId) : undefined;

  const history = m.amountHistory ?? [];
  const showChart = history.length >= 2 && (m.billingNature === 'DYNAMIC' || new Set(history.map((h) => h.amount)).size > 1);

  return { hike, amount, total, nextDue, brand: m.billerName.split(' ')[0], active, last, failing, balance, shortfall, lowFunds, queued, upcomingLow, showChart };
}
