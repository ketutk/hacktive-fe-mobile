import { NOW, makeMandateDetail, makeRecentTx } from '../../../test-utils/fixtures';
import type { LowFundsAlert } from '../derive';
import { deriveMandateDetail } from '../mandate-detail';

const hike = { detected: true, previousAmount: '186000.00', currentAmount: '225000.00', increasePercent: '20.97' };
const balance = (value: string | undefined) => () => value;
/** Debet tanggal 1 Des 2026 pukul 05.15 WIB, sehari sebelum NOW. */
const failedYesterday = (o = {}) => makeRecentTx({ status: 'FAILED', failureReason: 'Insufficient Balance', executedAt: '2026-11-30T22:15:00.000Z', ...o });
const lowAlert: LowFundsAlert = { mandateId: 2, name: 'Netflix', dueDate: '2026-12-28', total: '188000.00', shortfall: '1000.00' };

describe('deriveMandateDetail: nominal', () => {
  it('menjumlahkan tagihan dan biaya admin', () => {
    // Arrange
    const mandate = makeMandateDetail();

    // Act
    const s = deriveMandateDetail(mandate, NOW, balance('0'), []);

    // Assert
    expect(s.total.toFixed(2)).toBe('188000.00');
    expect(s).toMatchObject({ amount: '186000.00', nextDue: '2026-12-28', brand: 'Netflix', hike: null });
  });

  it('memakai nominal baru saat tarif naik', () => {
    // Arrange
    const mandate = makeMandateDetail({ priceHike: hike });

    // Act
    const s = deriveMandateDetail(mandate, NOW, balance('0'), []);

    // Assert
    expect(s.amount).toBe('225000.00');
    expect(s.total.toFixed(2)).toBe('227000.00');
  });

  it('mengabaikan data kenaikan yang tidak terdeteksi', () => {
    // Arrange
    const mandate = makeMandateDetail({ priceHike: { ...hike, detected: false } });

    // Act
    const s = deriveMandateDetail(mandate, NOW, balance('0'), []);

    // Assert
    expect(s).toMatchObject({ hike: null, amount: '186000.00' });
  });
});

describe('deriveMandateDetail: debet gagal', () => {
  it('menghitung kekurangan saldo termasuk biaya admin', () => {
    // Arrange
    const mandate = makeMandateDetail({ billingCycleDay: 1, recentTransactions: [failedYesterday()] });

    // Act
    const s = deriveMandateDetail(mandate, NOW, balance('100000.00'), []);

    // Assert
    expect(s).toMatchObject({ failing: true, lowFunds: true, queued: false });
    expect(s.shortfall.toFixed(2)).toBe('88000.00');
  });

  it.each(['188000.00', '5000000.00'])('tidak lagi menandai saldo kurang setelah saldo diisi menjadi %s', (saldo) => {
    // Arrange
    const mandate = makeMandateDetail({ billingCycleDay: 1, recentTransactions: [failedYesterday()] });

    // Act
    const s = deriveMandateDetail(mandate, NOW, balance(saldo), []);

    // Assert
    expect(s).toMatchObject({ failing: true, lowFunds: false });
    expect(s.shortfall.isZero()).toBe(true);
  });

  it('menandai antrean ulang tanpa menyebut saldo kurang untuk gangguan mitra', () => {
    // Arrange
    const tx = failedYesterday({ status: 'RETRY_QUEUE', failureReason: 'Partner Gateway Timeout' });
    const mandate = makeMandateDetail({ billingCycleDay: 1, recentTransactions: [tx] });

    // Act
    const s = deriveMandateDetail(mandate, NOW, balance('0.00'), []);

    // Assert
    expect(s).toMatchObject({ failing: true, queued: true, lowFunds: false });
  });

  it('tidak menebak kekurangan saat saldo belum termuat', () => {
    // Arrange
    const mandate = makeMandateDetail({ billingCycleDay: 1, recentTransactions: [failedYesterday()] });

    // Act
    const s = deriveMandateDetail(mandate, NOW, balance(undefined), []);

    // Assert
    expect(s).toMatchObject({ failing: true, lowFunds: false, balance: undefined });
    expect(s.shortfall.isZero()).toBe(true);
  });

  it('mengabaikan kegagalan dari siklus tagihan yang sudah lewat', () => {
    // Arrange: gagal 28 Okt, tagihan 28 Nov sudah lewat
    const mandate = makeMandateDetail({ recentTransactions: [failedYesterday({ executedAt: '2026-10-27T22:15:00.000Z' })] });

    // Act
    const s = deriveMandateDetail(mandate, NOW, balance('0.00'), []);

    // Assert
    expect(s).toMatchObject({ failing: false, lowFunds: false });
  });

  it.each(['PAUSED', 'TERMINATED'] as const)('tidak menampilkan alur gagal untuk langganan %s', (status) => {
    // Arrange
    const mandate = makeMandateDetail({ status, billingCycleDay: 1, recentTransactions: [failedYesterday()] });

    // Act
    const s = deriveMandateDetail(mandate, NOW, balance('0.00'), [lowAlert]);

    // Assert
    expect(s).toMatchObject({ active: false, failing: false, upcomingLow: undefined });
  });
});

describe('deriveMandateDetail: pengingat dan grafik', () => {
  it('menampilkan pengingat saldo kurang milik langganan ini saja', () => {
    // Arrange
    const alerts = [{ ...lowAlert, mandateId: 99 }, lowAlert];

    // Act
    const s = deriveMandateDetail(makeMandateDetail(), NOW, balance('0.00'), alerts);

    // Assert
    expect(s.upcomingLow).toBe(lowAlert);
  });

  it('tidak menampilkan pengingat selama debet terakhir masih gagal', () => {
    // Arrange
    const mandate = makeMandateDetail({ billingCycleDay: 1, recentTransactions: [failedYesterday()] });

    // Act
    const s = deriveMandateDetail(mandate, NOW, balance('0.00'), [lowAlert]);

    // Assert
    expect(s.upcomingLow).toBeUndefined();
  });

  it.each([
    { kasus: 'belum ada riwayat', nature: 'DYNAMIC', amounts: undefined, expected: false },
    { kasus: 'baru satu titik', nature: 'DYNAMIC', amounts: ['1'], expected: false },
    { kasus: 'nominal tetap tidak berubah', nature: 'FIXED', amounts: ['1', '1'], expected: false },
    { kasus: 'nominal tetap berubah', nature: 'FIXED', amounts: ['1', '2'], expected: true },
    { kasus: 'tagihan dinamis', nature: 'DYNAMIC', amounts: ['1', '1'], expected: true },
  ] as const)('grafik = $expected saat $kasus', ({ nature, amounts, expected }) => {
    // Arrange
    const amountHistory = amounts?.map((amount, i) => ({ month: `2026-0${i + 1}`, amount }));

    // Act
    const s = deriveMandateDetail(makeMandateDetail({ billingNature: nature, amountHistory }), NOW, balance('0'), []);

    // Assert
    expect(s.showChart).toBe(expected);
  });
});
