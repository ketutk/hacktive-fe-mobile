import { NOW, makeBiller } from '../../../test-utils/fixtures';
import { billerSubtitle, billingDayFor, maintenanceMessage, refInputFor } from '../activation';

describe('billingDayFor', () => {
  it('mengutamakan tanggal dari hasil cek tagihan', () => {
    // Arrange
    const biller = makeBiller({ billerCode: 'NETFLIX_STD' });

    // Act
    const day = billingDayFor(biller, NOW, 31);

    // Assert
    expect(day).toBe(31);
  });

  it.each([0, 32, 1.5, null, undefined])('memakai tabel biller saat tanggal dari server tidak valid: %s', (inquiryDay) => {
    // Arrange
    const biller = makeBiller({ billerCode: 'NETFLIX_STD' });

    // Act
    const day = billingDayFor(biller, NOW, inquiryDay);

    // Assert
    expect(day).toBe(28);
  });

  it('memakai tanggal hari ini WIB untuk biller yang tidak dikenal', () => {
    // Arrange: 1 Des 20.00 UTC = 2 Des di Jakarta
    const now = new Date('2026-12-01T20:00:00.000Z');

    // Act
    const day = billingDayFor(makeBiller({ billerCode: 'BARU' }), now);

    // Assert
    expect(day).toBe(2);
  });

  it('membatasi tanggal cadangan di 28 supaya ada di setiap bulan', () => {
    // Arrange
    const now = new Date('2026-12-31T05:00:00.000Z');

    // Act
    const day = billingDayFor(makeBiller({ billerCode: 'BARU' }), now);

    // Assert
    expect(day).toBe(28);
  });
});

describe('refInputFor', () => {
  it('meminta email untuk biller dengan validator email', () => {
    // Arrange
    const biller = makeBiller({ regexValidator: '^[^@]+@[^@]+$' });

    // Act
    const input = refInputFor(biller);

    // Assert
    expect(input).toMatchObject({ isEmail: true, label: 'Email akun Netflix', keyboardType: 'email-address' });
  });

  it.each([
    { regex: '^[0-9]{11,12}$', label: 'ID Pelanggan PLN (11–12 digit)', placeholder: '11–12 angka' },
    { regex: '^[0-9]{12}$', label: 'ID Pelanggan PLN (12 digit)', placeholder: '12 angka' },
    { regex: null, label: 'ID Pelanggan PLN', placeholder: 'Masukkan ID pelanggan' },
  ])('menyusun label angka dari validator $regex', ({ regex, label, placeholder }) => {
    // Arrange
    const biller = makeBiller({ billerCode: 'PLN_POST', displayName: 'PLN Pascabayar', regexValidator: regex });

    // Act
    const input = refInputFor(biller);

    // Assert
    expect(input).toMatchObject({ isEmail: false, label, placeholder, keyboardType: 'number-pad' });
  });

  it('mengenali layanan streaming sebagai email walau validator kosong', () => {
    // Arrange
    const biller = makeBiller({ regexValidator: null });

    // Act
    const input = refInputFor(biller);

    // Assert
    expect(input.isEmail).toBe(true);
  });
});

describe('maintenanceMessage', () => {
  const general = 'Layanan sedang dalam perbaikan. Coba lagi nanti.';

  it.each([
    { kasus: 'tidak dijadwalkan', until: null },
    { kasus: 'sudah lewat', until: '2026-12-02T07:00:00.000Z' },
    { kasus: 'rusak', until: 'besok' },
  ])('memakai pesan umum saat perkiraan selesai $kasus', ({ until }) => {
    // Arrange
    const biller = { maintenanceUntil: until };

    // Act
    const message = maintenanceMessage(biller, NOW);

    // Assert
    expect(message).toBe(general);
  });

  it('hanya menyebut jam saat selesai hari ini', () => {
    // Arrange
    const biller = { maintenanceUntil: '2026-12-02T09:02:00.000Z' };

    // Act
    const message = maintenanceMessage(biller, NOW);

    // Assert
    expect(message).toBe('Layanan sedang dalam perbaikan dan diperkirakan aktif kembali pukul 16.02 WIB.');
  });

  it('menyebut tanggal saat selesai di hari lain', () => {
    // Arrange: 2 Des 18.00 UTC = 3 Des 01.00 WIB
    const biller = { maintenanceUntil: '2026-12-02T18:00:00.000Z' };

    // Act
    const message = maintenanceMessage(biller, NOW);

    // Assert
    expect(message).toBe('Layanan sedang dalam perbaikan dan diperkirakan aktif kembali 3 Des 2026 pukul 01.00 WIB.');
  });
});

describe('billerSubtitle', () => {
  it('membedakan nominal tetap dan berubah', () => {
    // Arrange
    const [fixed, dynamic] = [makeBiller(), makeBiller({ billingNature: 'DYNAMIC' })];

    // Act
    const labels = [billerSubtitle(fixed), billerSubtitle(dynamic)];

    // Assert
    expect(labels[0]).toMatch(/· Nominal tetap$/);
    expect(labels[1]).toMatch(/· Nominal berubah$/);
  });
});
