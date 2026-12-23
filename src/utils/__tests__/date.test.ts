import { clampBillingDay, formatDate, nextDueDate, relativeTime } from '../date';

describe('formatDate', () => {
  it('memakai tanggal WIB saat waktu UTC sudah melewati tengah malam di Jakarta', () => {
    // Arrange: 20.00 UTC = 03.00 WIB keesokan harinya
    const utc = '2026-12-01T20:00:00.000Z';

    // Act
    const result = formatDate(utc);

    // Assert
    expect(result).toBe('2 Des 2026');
  });

  it('menampilkan tanggal kalender apa adanya tanpa konversi zona', () => {
    // Arrange
    const dateKey = '2026-12-25';

    // Act
    const result = formatDate(dateKey);

    // Assert
    expect(result).toBe('25 Des 2026');
  });
});

describe('clampBillingDay', () => {
  it.each([
    { bulan: 'Februari biasa', year: 2026, month: 2, expected: 28 },
    { bulan: 'Februari kabisat', year: 2028, month: 2, expected: 29 },
    { bulan: 'April', year: 2026, month: 4, expected: 30 },
    { bulan: 'Desember', year: 2026, month: 12, expected: 31 },
  ])('memotong tanggal tagih 31 menjadi $expected pada $bulan', ({ year, month, expected }) => {
    // Arrange
    const billingDay = 31;

    // Act
    const result = clampBillingDay(year, month, billingDay);

    // Assert
    expect(result).toBe(expected);
  });
});

describe('nextDueDate', () => {
  it('memakai bulan ini saat tanggal tagih belum lewat', () => {
    // Arrange
    const now = new Date('2026-12-02T07:02:00.000Z');

    // Act
    const result = nextDueDate(25, now);

    // Assert
    expect(result).toBe('2026-12-25');
  });

  it('memakai hari ini saat tanggal tagih jatuh hari ini', () => {
    // Arrange
    const now = new Date('2026-12-02T07:02:00.000Z');

    // Act
    const result = nextDueDate(2, now);

    // Assert
    expect(result).toBe('2026-12-02');
  });

  it('pindah ke bulan berikutnya dan memotong tanggal ke akhir bulan pendek', () => {
    // Arrange
    const now = new Date('2026-01-31T18:00:00.000Z'); // 1 Feb 2026, 01.00 WIB

    // Act
    const result = nextDueDate(31, now);

    // Assert
    expect(result).toBe('2026-02-28');
  });

  it('pindah ke Januari tahun berikutnya saat tagihan Desember sudah lewat', () => {
    // Arrange
    const now = new Date('2026-12-02T07:02:00.000Z');

    // Act
    const result = nextDueDate(1, now);

    // Assert
    expect(result).toBe('2027-01-01');
  });
});

describe('relativeTime', () => {
  it.each([
    { iso: '2026-12-02T07:01:50.000Z', expected: 'Baru saja' },
    { iso: '2026-12-02T06:57:00.000Z', expected: '5 menit lalu' },
    { iso: '2026-12-02T05:00:00.000Z', expected: '2 jam lalu' },
    { iso: '2026-12-01T05:00:00.000Z', expected: 'Kemarin' },
    { iso: '2026-11-29T05:00:00.000Z', expected: '3 hari lalu' },
    { iso: '2026-11-20T05:00:00.000Z', expected: '20 Nov' },
    { iso: '2025-11-20T05:00:00.000Z', expected: '20 Nov 2025' },
  ])('menampilkan "$expected" untuk $iso', ({ iso, expected }) => {
    // Arrange
    const now = new Date('2026-12-02T07:02:00.000Z');

    // Act
    const result = relativeTime(iso, now);

    // Assert
    expect(result).toBe(expected);
  });
});
