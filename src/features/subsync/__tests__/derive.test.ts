import { dueWithin, lowFundsAlerts, mandateChip, type CalendarItem } from '../derive';

const hike = { detected: true, previousAmount: '186000.00', currentAmount: '225000.00', increasePercent: '20.97' };

function makeItem(overrides: Partial<CalendarItem> = {}): CalendarItem {
  return {
    mandateId: 1,
    billerId: 1,
    billerCode: 'NETFLIX_STD',
    displayName: 'Netflix',
    category: 'STREAMING',
    billingNature: 'FIXED',
    billingCycleDay: 5,
    effectiveDueDate: '2026-12-05',
    estimatedAmount: '78500.00',
    bniFee: '1500.00',
    estimatedTotal: '80000.00',
    status: 'ACTIVE',
    paymentStatus: 'UPCOMING',
    ...overrides,
  };
}

describe('mandateChip', () => {
  it('mengutamakan Dijeda di atas gagal bayar dan tarif naik', () => {
    // Arrange
    const item = makeItem({ status: 'PAUSED', paymentStatus: 'FAILED', priceHike: hike });

    // Act
    const chip = mandateChip(item);

    // Assert
    expect(chip).toEqual({ label: 'Dijeda', tone: 'neutral' });
  });

  it('mengutamakan Gagal bayar di atas tarif naik', () => {
    // Arrange
    const item = makeItem({ paymentStatus: 'FAILED', priceHike: hike });

    // Act
    const chip = mandateChip(item);

    // Assert
    expect(chip).toEqual({ label: 'Gagal bayar', tone: 'danger' });
  });

  it('mengutamakan Tarif naik di atas Lunas', () => {
    // Arrange
    const item = makeItem({ paymentStatus: 'PAID', priceHike: hike });

    // Act
    const chip = mandateChip(item);

    // Assert
    expect(chip).toEqual({ label: 'Tarif naik', tone: 'warning' });
  });

  it('menampilkan Aktif saat BE belum mengirim paymentStatus dan priceHike', () => {
    // Arrange
    const item = makeItem({ paymentStatus: undefined, priceHike: undefined });

    // Act
    const chip = mandateChip(item);

    // Assert
    expect(chip).toEqual({ label: 'Aktif', tone: 'success' });
  });
});

describe('dueWithin', () => {
  it('memuat hari ini sampai hari terakhir jendela, urut dari yang terdekat', () => {
    // Arrange
    const items = [
      makeItem({ mandateId: 1, effectiveDueDate: '2026-12-09' }),
      makeItem({ mandateId: 2, effectiveDueDate: '2026-12-02' }),
      makeItem({ mandateId: 3, effectiveDueDate: '2026-12-01' }),
      makeItem({ mandateId: 4, effectiveDueDate: '2026-12-10' }),
    ];

    // Act
    const result = dueWithin(items, '2026-12-02', 7);

    // Assert
    expect(result.map((i) => i.mandateId)).toEqual([2, 1]);
  });

  it('melewati langganan yang dijeda atau sudah lunas', () => {
    // Arrange
    const items = [makeItem({ mandateId: 1, status: 'PAUSED' }), makeItem({ mandateId: 2, paymentStatus: 'PAID' }), makeItem({ mandateId: 3 })];

    // Act
    const result = dueWithin(items, '2026-12-02', 7);

    // Assert
    expect(result.map((i) => i.mandateId)).toEqual([3]);
  });
});

describe('lowFundsAlerts', () => {
  it('menghitung kekurangan tagihan kedua setelah saldo dipakai tagihan pertama', () => {
    // Arrange: saldo 100.000 cukup untuk tiap tagihan, tetapi tidak untuk keduanya
    const soon = [
      makeItem({ mandateId: 1, displayName: 'Netflix', estimatedTotal: '80000.00', effectiveDueDate: '2026-12-05' }),
      makeItem({ mandateId: 2, displayName: 'Spotify', estimatedTotal: '50000.00', effectiveDueDate: '2026-12-07' }),
    ];

    // Act
    const result = lowFundsAlerts(soon, () => 10, () => '100000.00');

    // Assert
    expect(result).toEqual([{ mandateId: 2, name: 'Spotify', dueDate: '2026-12-07', total: '50000.00', shortfall: '30000.00' }]);
  });

  it('melewati langganan yang saldo rekeningnya tidak diketahui', () => {
    // Arrange
    const soon = [makeItem()];

    // Act
    const result = lowFundsAlerts(soon, () => 10, () => undefined);

    // Assert
    expect(result).toEqual([]);
  });
});
