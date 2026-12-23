import { NOW, makeNotification, makeTransaction } from '../../../test-utils/fixtures';
import {
  failureLabel,
  groupTxByMonth,
  mandateNumberOf,
  matchesNotifFilter,
  notifKind,
  notifText,
  notifTime,
  receiptHeadline,
  receiptNumber,
  txChip,
  txDateTime,
} from '../history';

describe('failureLabel', () => {
  it.each([
    { failureReason: 'Max retry attempts exceeded (3): Partner Timeout', expected: 'Gagal setelah 3× percobaan' },
    { failureReason: 'Insufficient Balance', expected: 'Saldo tidak cukup' },
    { failureReason: 'Gateway timed out', expected: 'Biller tidak merespons' },
    { failureReason: 'Under maintenance', expected: 'Biller sedang perbaikan' },
    { failureReason: 'Account blocked', expected: 'Rekening tidak dapat didebet' },
    { failureReason: 'Service unavailable', expected: 'Biller sedang gangguan' },
    { failureReason: 'Rejected by partner', expected: 'Ditolak biller' },
    { failureReason: null, expected: 'Tidak diketahui' },
  ])('menerjemahkan "$failureReason" menjadi "$expected"', ({ failureReason, expected }) => {
    // Arrange
    const tx = { failureReason };

    // Act
    const label = failureLabel(tx);

    // Assert
    expect(label).toBe(expected);
  });

  it('mengutamakan kode dari server dibanding teks bebas', () => {
    // Arrange
    const tx = { failureCode: 'PARTNER_REJECTED', failureReason: 'Insufficient Balance' } as const;

    // Act
    const label = failureLabel(tx);

    // Assert
    expect(label).toBe('Ditolak biller');
  });

  it.each([
    { failureReason: 'NullPointerException at line 42', failureCode: null },
    { failureReason: 'x', failureCode: 'KODE_BARU' as never },
  ])('tidak menampilkan detail teknis yang tidak dikenal ke nasabah', (tx) => {
    // Arrange
    const unknown = 'Tidak diketahui';

    // Act
    const label = failureLabel(tx);

    // Assert
    expect(label).toBe(unknown);
  });
});

describe('txChip dan receiptHeadline', () => {
  it.each([
    { tx: { status: 'SUCCESS', retryCount: 0 }, label: 'Berhasil', tone: 'success' },
    { tx: { status: 'SUCCESS', retryCount: 2 }, label: 'Berhasil (dicoba ulang)', tone: 'success' },
    { tx: { status: 'FAILED', retryCount: 0, failureReason: 'Insufficient Balance' }, label: 'Gagal — Saldo tidak cukup', tone: 'danger' },
    { tx: { status: 'FAILED', retryCount: 3 }, label: 'Gagal', tone: 'danger' },
    { tx: { status: 'RETRY_QUEUE', retryCount: 1 }, label: 'Dicoba ulang', tone: 'warning' },
    { tx: { status: 'PENDING', retryCount: 0 }, label: 'Diproses', tone: 'neutral' },
  ] as const)('chip "$label" untuk status $tx.status', ({ tx, label, tone }) => {
    // Arrange
    const expected = { label, tone };

    // Act
    const chip = txChip(tx);

    // Assert
    expect(chip).toEqual(expected);
  });

  it.each([
    { tx: { status: 'SUCCESS', failureReason: null }, text: 'Pembayaran Berhasil' },
    { tx: { status: 'FAILED', failureReason: null, failureCode: 'INSUFFICIENT_BALANCE' }, text: 'Pembayaran Gagal,\nSaldo Anda Tidak Cukup' },
    { tx: { status: 'FAILED', failureReason: 'Rejected' }, text: 'Pembayaran Gagal' },
    { tx: { status: 'RETRY_QUEUE', failureReason: null }, text: 'Pembayaran Tertunda,\nAkan Dicoba Ulang' },
    { tx: { status: 'PENDING', failureReason: null }, text: 'Pembayaran Diproses' },
  ] as const)('judul struk untuk $tx.status: $text', ({ tx, text }) => {
    // Arrange
    const expected = text;

    // Act
    const headline = receiptHeadline(tx);

    // Assert
    expect(headline.text).toBe(expected);
  });
});

describe('nomor referensi', () => {
  it('memakai nomor dari server bila ada', () => {
    // Arrange
    const tx = makeTransaction({ referenceNumber: 'NETFLIX-20261128-0042' });

    // Act
    const number = receiptNumber(tx);

    // Assert
    expect(number).toBe('NETFLIX-20261128-0042');
  });

  it('menyusun nomor struk dengan tanggal WIB', () => {
    // Arrange: 27 Nov 22.15 UTC = 28 Nov WIB
    const tx = makeTransaction({ billerCode: 'NETFLIX_STD', executedAt: '2026-11-27T22:15:00.000Z' });

    // Act
    const number = receiptNumber(tx);

    // Assert
    expect(number).toBe('NETFLIX-STD-20261128-0042');
  });

  it('tetap menghasilkan nomor saat kode biller kosong', () => {
    // Arrange
    const tx = makeTransaction({ billerCode: null });

    // Act
    const number = receiptNumber(tx);

    // Assert
    expect(number).toBe('SUBSYNC-20261128-0042');
  });

  it.each([
    { mandateNumber: 'MDT-SERVER', expected: 'MDT-SERVER' },
    { mandateNumber: undefined, expected: 'MDT-20261202-0007' },
  ])('nomor mandat = $expected', ({ mandateNumber, expected }) => {
    // Arrange
    const mandate = { mandateId: 7, createdAt: '2026-12-01T18:00:00.000Z', mandateNumber };

    // Act
    const number = mandateNumberOf(mandate);

    // Assert
    expect(number).toBe(expected);
  });
});

describe('groupTxByMonth', () => {
  it('mengelompokkan menurut bulan WIB, terbaru dulu', () => {
    // Arrange: transaksi 2 terjadi 30 Nov UTC tetapi sudah 1 Des di Jakarta
    const items = [makeTransaction({ transactionId: 1, executedAt: '2026-11-20T00:00:00.000Z' }), makeTransaction({ transactionId: 2, executedAt: '2026-11-30T18:00:00.000Z' })];

    // Act
    const groups = groupTxByMonth(items);

    // Assert
    expect(groups.map((g) => [g.label, g.items.map((t) => t.transactionId)])).toEqual([
      ['Desember 2026', [2]],
      ['November 2026', [1]],
    ]);
  });
});

describe('waktu', () => {
  it('txDateTime memakai WIB', () => {
    // Arrange
    const iso = '2026-11-30T22:06:00.000Z';

    // Act
    const text = txDateTime(iso);

    // Assert
    expect(text).toBe('1 Des 2026, 05.06 WIB');
  });

  it.each([
    { iso: '2026-12-01T22:00:00.000Z', expected: '05.00' },
    { iso: '2026-11-30T22:06:00.000Z', expected: 'Kemarin 05.06' },
    { iso: '2026-11-29T22:06:00.000Z', expected: '30 Nov' },
  ])('notifTime menampilkan "$expected"', ({ iso, expected }) => {
    // Arrange
    const now = NOW;

    // Act
    const text = notifTime(iso, now);

    // Assert
    expect(text).toBe(expected);
  });
});

describe('filter dan jenis notifikasi', () => {
  it.each([
    { filter: 'ALL', expected: ['MANDATE_REMINDER', 'PRICE_HIKE_ALERT', 'DEBIT_SUCCESS', 'DEBIT_FAILED'] },
    { filter: 'REMINDER', expected: ['MANDATE_REMINDER'] },
    { filter: 'ALERT', expected: ['PRICE_HIKE_ALERT', 'DEBIT_FAILED'] },
    { filter: 'RECEIPT', expected: ['DEBIT_SUCCESS', 'DEBIT_FAILED'] },
  ] as const)('filter $filter', ({ filter, expected }) => {
    // Arrange
    const items = [
      makeNotification({ eventType: 'MANDATE_REMINDER' }),
      makeNotification({ eventType: 'PRICE_HIKE_ALERT' }),
      makeNotification({ eventType: 'DEBIT_SUCCESS', category: 'TRANSACTION' }),
      makeNotification({ eventType: 'DEBIT_FAILED', category: 'TRANSACTION' }),
    ];

    // Act
    const shown = items.filter((n) => matchesNotifFilter(n, filter));

    // Assert
    expect(shown.map((n) => n.eventType)).toEqual(expected);
  });

  it.each([
    ['MANUAL_REMINDER', 'reminder'],
    ['PRICE_HIKE_ALERT', 'priceHike'],
    ['DEBIT_SUCCESS', 'success'],
    ['DEBIT_FAILED', 'failed'],
    ['LOGIN_BARU', 'other'],
  ])('jenis %s adalah %s', (eventType, expected) => {
    // Arrange
    const event = eventType;

    // Act
    const kind = notifKind(event);

    // Assert
    expect(kind).toBe(expected);
  });
});

describe('notifText: pengingat', () => {
  const reminder = (metadata: Record<string, unknown> | null, o = {}) => makeNotification({ metadata, title: 'Upcoming Auto-Debit: Netflix', body: '-', ...o });

  it('menyusun nominal dan tanggal dari metadata', () => {
    // Arrange
    const n = reminder({ billerName: 'Netflix', totalEstimated: '188000.00', daysBefore: 3, dueDate: '2026-12-28', flags: { balanceSufficient: true } });

    // Act
    const text = notifText(n);

    // Assert
    expect(text).toEqual({ title: 'Pengingat debet: Netflix', body: 'Netflix (Rp188.000) akan didebet pada 28 Des. Saldo kamu mencukupi.', lowFunds: false });
  });

  it('mengutamakan peringatan saldo kurang di atas tarif naik', () => {
    // Arrange
    const n = reminder({ billerName: 'Netflix', totalEstimated: '227000.00', daysBefore: 3, flags: { balanceSufficient: false, priceHikeDetected: true } });

    // Act
    const text = notifText(n);

    // Assert
    expect(text.title).toBe('Saldo kurang untuk Netflix');
    expect(text.lowFunds).toBe(true);
  });

  it('memberi judul tarif naik untuk PRICE_HIKE_ALERT', () => {
    // Arrange
    const n = reminder({ billerName: 'Netflix', totalEstimated: '227000.00', daysBefore: '3' }, { eventType: 'PRICE_HIKE_ALERT' });

    // Act
    const text = notifText(n);

    // Assert
    expect(text.title).toBe('Tarif Netflix naik');
    expect(text.body).toBe('Netflix (Rp227.000) akan didebet dalam 3 hari.');
  });

  it('menerjemahkan notifikasi lama berbahasa Inggris', () => {
    // Arrange
    const n = reminder(null, { body: 'Rp 56490.00 will be debited in 0 days for Spotify Premium.' });

    // Act
    const text = notifText(n);

    // Assert
    expect(text.body).toBe('Spotify Premium (Rp56.490) akan didebet hari ini.');
  });

  it('memakai tanggal tagih mandat saat metadata tidak memuat tanggal', () => {
    // Arrange
    const n = reminder({ totalEstimated: '188000.00', daysBefore: 3 });

    // Act
    const text = notifText(n, { billerName: 'Netflix Standard', billingCycleDay: 28 });

    // Assert
    expect(text.body).toBe('Netflix Standard (Rp188.000) akan didebet tanggal 28.');
  });

  it('menampilkan teks asli saat nominal tidak bisa dibaca', () => {
    // Arrange
    const n = reminder({}, { title: 'Judul', body: 'Isi asli' });

    // Act
    const text = notifText(n);

    // Assert
    expect(text).toEqual({ title: 'Judul', body: 'Isi asli', lowFunds: false });
  });
});

describe('notifText: hasil debet', () => {
  it('menampilkan nominal untuk debet berhasil', () => {
    // Arrange
    const n = makeNotification({ eventType: 'DEBIT_SUCCESS', metadata: { billerName: 'Netflix', totalDebited: '188000.00' } });

    // Act
    const text = notifText(n);

    // Assert
    expect(text).toMatchObject({ title: 'Netflix berhasil didebet', body: 'Rp188.000 berhasil didebet untuk Netflix. Struk tersedia.' });
  });

  it('menyebut alasan gagal dan bahwa dana tidak terpotong', () => {
    // Arrange
    const n = makeNotification({ eventType: 'DEBIT_FAILED', metadata: { billerName: 'Netflix', totalDebited: '188000.00', failureCode: 'INSUFFICIENT_BALANCE' } });

    // Act
    const text = notifText(n);

    // Assert
    expect(text.body).toBe('Autodebet Rp188.000 untuk Netflix gagal (saldo tidak cukup). Tidak ada dana yang terpotong.');
  });

  it('membaca alasan dari notifikasi gagal lama dan menyembunyikan yang tidak dikenal', () => {
    // Arrange
    const n = makeNotification({ eventType: 'DEBIT_FAILED', title: 'Auto-Debit Failed: Netflix', body: 'Payment of Rp 188.000 failed (SQLSTATE 40001).' });

    // Act
    const text = notifText(n);

    // Assert
    expect(text.body).toBe('Autodebet Rp188.000 untuk Netflix gagal. Tidak ada dana yang terpotong.');
  });

  it.each([
    { kasus: 'sudah berbahasa Indonesia', title: 'Debet berhasil: Netflix', metadata: null },
    { kasus: 'tidak memuat nominal', title: 'x', metadata: { billerName: 'Netflix' } },
  ])('menampilkan teks asli saat notifikasi $kasus', ({ title, metadata }) => {
    // Arrange
    const n = makeNotification({ eventType: 'DEBIT_SUCCESS', title, body: 'Isi asli', metadata });

    // Act
    const text = notifText(n);

    // Assert
    expect(text).toEqual({ title, body: 'Isi asli', lowFunds: false });
  });

  it('menampilkan jenis notifikasi lain apa adanya', () => {
    // Arrange
    const n = makeNotification({ eventType: 'LOGIN_BARU', title: 'Login baru', body: 'Dari HP lain' });

    // Act
    const text = notifText(n);

    // Assert
    expect(text).toEqual({ title: 'Login baru', body: 'Dari HP lain', lowFunds: false });
  });
});
