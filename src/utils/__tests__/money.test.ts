import { formatPercentChange, formatRp, isBalanceSufficient, sumMoney } from '../money';

describe('formatRp', () => {
  it('memformat nominal dengan titik ribuan tanpa desimal', () => {
    // Arrange
    const amount = '1623990.00';

    // Act
    const result = formatRp(amount);

    // Assert
    expect(result).toBe('Rp1.623.990');
  });

  it('menampilkan Rp0 untuk nominal nol', () => {
    // Arrange
    const amount = '0.00';

    // Act
    const result = formatRp(amount);

    // Assert
    expect(result).toBe('Rp0');
  });

  it('menaruh tanda minus di depan Rp untuk nominal negatif', () => {
    // Arrange
    const amount = '-56490.00';

    // Act
    const result = formatRp(amount);

    // Assert
    expect(result).toBe('-Rp56.490');
  });

  it('membulatkan setengah rupiah ke atas', () => {
    // Arrange
    const amount = '1000.50';

    // Act
    const result = formatRp(amount);

    // Assert
    expect(result).toBe('Rp1.001');
  });

  it('menambahkan tanda plus untuk nominal positif saat opsi sign aktif', () => {
    // Arrange
    const amount = '12000';

    // Act
    const result = formatRp(amount, { sign: true });

    // Assert
    expect(result).toBe('+Rp12.000');
  });
});

describe('sumMoney', () => {
  it('menjumlahkan nominal desimal tanpa galat pembulatan', () => {
    // Arrange
    const amounts = ['0.10', '0.20', '56490.00'];

    // Act
    const result = sumMoney(amounts);

    // Assert
    expect(result).toBe('56490.30');
  });

  it('mengembalikan 0.00 untuk daftar kosong', () => {
    // Arrange
    const amounts: string[] = [];

    // Act
    const result = sumMoney(amounts);

    // Assert
    expect(result).toBe('0.00');
  });
});

describe('isBalanceSufficient', () => {
  it.each([
    { kondisi: 'kurang satu sen', balance: '56489.99', expected: false },
    { kondisi: 'pas dengan tagihan', balance: '56490.00', expected: true },
    { kondisi: 'lebih dari tagihan', balance: '100000.00', expected: true },
  ])('mengembalikan $expected saat saldo $kondisi', ({ balance, expected }) => {
    // Arrange
    const requiredTotal = '56490.00';

    // Act
    const result = isBalanceSufficient(balance, requiredTotal);

    // Assert
    expect(result).toBe(expected);
  });
});

describe('formatPercentChange', () => {
  it('menampilkan kenaikan dengan satu desimal dan koma', () => {
    // Arrange
    const from = '59000.00';
    const to = '71000.00';

    // Act
    const result = formatPercentChange(from, to);

    // Assert
    expect(result).toBe('20,3%');
  });

  it('mengembalikan 0% saat harga awal nol agar tidak membagi dengan nol', () => {
    // Arrange
    const from = '0';
    const to = '71000.00';

    // Act
    const result = formatPercentChange(from, to);

    // Assert
    expect(result).toBe('0%');
  });
});
