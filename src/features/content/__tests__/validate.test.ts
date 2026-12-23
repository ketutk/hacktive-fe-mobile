import type { RawContentDoc } from '../types';
import { contactHref, normalizeEmail, normalizePhone, normalizePosition, parseBanner, parseContact, parseFaq, parseLocation, toDateValue } from '../validate';

const base = { schemaVersion: 1, order: 1, active: true };
const doc = (data: Record<string, unknown>, id = 'x'): RawContentDoc => ({ id, data: { ...base, ...data } });
const banner = (o = {}) => doc({ title: 'Promo', subtitle: 'Akhir tahun', ...o });
const faq = (o = {}) => doc({ question: 'Apa itu?', answer: 'Fitur', ...o });
const contact = (o = {}) => doc({ label: 'BNI Call', type: 'phone', value: '1500046', ...o });
const location = (o = {}) => doc({ name: 'Cabang A', type: 'branch', address: 'Jl. Merdeka 1', position: { latitude: -6.17, longitude: 106.82 }, ...o });

describe('dokumen konten', () => {
  it('menerima dokumen yang lengkap', () => {
    // Arrange
    const docs = [banner(), faq(), contact(), location()];

    // Act
    const parsed = [parseBanner(docs[0]), parseFaq(docs[1]), parseContact(docs[2]), parseLocation(docs[3])];

    // Assert
    expect(parsed.every((p) => p !== null)).toBe(true);
  });

  it.each([
    { kasus: 'versi skema lain', o: { schemaVersion: 2 } },
    { kasus: 'versi skema berupa teks', o: { schemaVersion: '1' } },
    { kasus: 'active bukan boolean', o: { active: 'true' } },
    { kasus: 'order bukan angka', o: { order: Number.NaN } },
    { kasus: 'tanggal mulai rusak', o: { startAt: 'besok' } },
    { kasus: 'berakhir sebelum mulai', o: { startAt: '2026-12-10T00:00:00Z', endAt: '2026-12-01T00:00:00Z' } },
  ])('membuang dokumen dengan $kasus', ({ o }) => {
    // Arrange
    const invalid = faq(o);

    // Act
    const parsed = parseFaq(invalid);

    // Assert
    expect(parsed).toBeNull();
  });

  it.each(['', 'x'.repeat(129)])('membuang dokumen dengan ID tidak wajar (panjang %#)', (id) => {
    // Arrange
    const invalid = { ...faq(), id };

    // Act
    const parsed = parseFaq(invalid);

    // Assert
    expect(parsed).toBeNull();
  });
});

describe('teks', () => {
  it.each([
    'Klik https://bni-promo.xyz',
    'Buka www.contoh',
    'Cek bit.ly/abc',
    'Promo di BNI-HADIAH.COM sekarang',
  ])('menolak tautan di dalam teks: %s', (answer) => {
    // Arrange
    const invalid = faq({ answer });

    // Act
    const parsed = parseFaq(invalid);

    // Assert
    expect(parsed).toBeNull();
  });

  it.each(['Biaya Rp1.500 per bulan', 'Buka 08.00 sampai 15.00'])('tidak salah mengira angka sebagai tautan: %s', (answer) => {
    // Arrange
    const valid = faq({ answer });

    // Act
    const parsed = parseFaq(valid);

    // Assert
    expect(parsed?.answer).toBe(answer);
  });

  it('menolak karakter pembalik arah teks yang bisa menyamarkan isi', () => {
    // Arrange
    const invalid = faq({ question: 'Aman\u202Etxt' });

    // Act
    const parsed = parseFaq(invalid);

    // Assert
    expect(parsed).toBeNull();
  });

  it.each([
    { panjang: 600, diterima: true },
    { panjang: 601, diterima: false },
  ])('jawaban $panjang karakter diterima = $diterima', ({ panjang, diterima }) => {
    // Arrange
    const entry = faq({ answer: 'a'.repeat(panjang) });

    // Act
    const parsed = parseFaq(entry);

    // Assert
    expect(parsed !== null).toBe(diterima);
  });

  it('mengubah \\n yang diketik di konsol menjadi baris baru', () => {
    // Arrange
    const entry = faq({ answer: 'Satu\\n  Dua' });

    // Act
    const parsed = parseFaq(entry);

    // Assert
    expect(parsed?.answer).toBe('Satu\nDua');
  });
});

describe('parseBanner', () => {
  it.each([
    { design: undefined, baris: 2, diterima: true },
    { design: undefined, baris: 3, diterima: false },
    { design: 'travel', baris: 3, diterima: true },
    { design: 'travel', baris: 4, diterima: false },
  ])('judul $baris baris dengan desain $design diterima = $diterima', ({ design, baris, diterima }) => {
    // Arrange
    const entry = banner({ design, title: Array(baris).fill('a').join('\n') });

    // Act
    const parsed = parseBanner(entry);

    // Assert
    expect(parsed !== null).toBe(diterima);
  });

  it('menolak desain yang tidak dikenal app', () => {
    // Arrange
    const entry = banner({ design: 'merah' });

    // Act
    const parsed = parseBanner(entry);

    // Assert
    expect(parsed).toBeNull();
  });
});

describe('kontak', () => {
  it.each(['cs@bni.co.id', ' CS@BNI.CO.ID ', 'cs@mail.bni.co.id'])('menerima email resmi: %s', (value) => {
    // Arrange
    const expected = value.trim().toLowerCase();

    // Act
    const email = normalizeEmail(value);

    // Assert
    expect(email).toBe(expected);
  });

  it.each(['cs@bni.co.id.penipu.com', 'cs@penipubni.co.id', 'cs@gmail.com', 'cs@bni.co.id?bcc=a@b.co', 'a@b@bni.co.id', 1500046])('menolak email di luar domain BNI: %s', (value) => {
    // Arrange
    const invalid = value;

    // Act
    const email = normalizeEmail(invalid);

    // Assert
    expect(email).toBeNull();
  });

  it.each(['1234', '1'.repeat(16), '1500046;ext=1', '*123#', '+', 1500046])('menolak nomor telepon tidak wajar: %s', (value) => {
    // Arrange
    const invalid = value;

    // Act
    const phone = normalizePhone(invalid);

    // Assert
    expect(phone).toBeNull();
  });

  it('merapikan nomor dan membuat tautan yang hanya berisi angka', () => {
    // Arrange
    const raw = ' +62  21 1500046 ';

    // Act
    const value = normalizePhone(raw)!;

    // Assert
    expect(value).toBe('+62 21 1500046');
    expect(contactHref({ type: 'phone', value })).toBe('tel:+62211500046');
  });

  it.each([
    { kasus: 'jenis tidak dikenal', o: { type: 'whatsapp' } },
    { kasus: 'email diberi jenis telepon', o: { value: 'cs@bni.co.id' } },
  ])('membuang kontak dengan $kasus', ({ o }) => {
    // Arrange
    const entry = contact(o);

    // Act
    const parsed = parseContact(entry);

    // Assert
    expect(parsed).toBeNull();
  });
});

describe('posisi', () => {
  it.each([
    { kasus: 'Singapura-Malaysia utara', position: { latitude: 7, longitude: 101 } },
    { kasus: 'lintang dan bujur tertukar', position: { latitude: 106.82, longitude: -6.17 } },
    { kasus: 'titik nol', position: { latitude: 0, longitude: 0 } },
    { kasus: 'koordinat berupa teks', position: { latitude: '-6.17', longitude: '106.82' } },
    { kasus: 'kosong', position: null },
  ])('menolak $kasus', ({ position }) => {
    // Arrange
    const invalid = position;

    // Act
    const result = normalizePosition(invalid);

    // Assert
    expect(result).toBeNull();
  });

  it('membuang lokasi yang posisinya di luar Indonesia', () => {
    // Arrange
    const entry = location({ position: { latitude: 35.6, longitude: 139.7 } });

    // Act
    const parsed = parseLocation(entry);

    // Assert
    expect(parsed).toBeNull();
  });
});

describe('toDateValue', () => {
  const expected = new Date('2026-12-01T00:00:00.000Z');

  it.each([
    { bentuk: 'Timestamp SDK', value: { toDate: () => new Date('2026-12-01T00:00:00.000Z') } },
    { bentuk: 'objek seconds', value: { seconds: 1796083200 } },
    { bentuk: 'string ISO', value: '2026-12-01T00:00:00.000Z' },
    { bentuk: 'Date', value: new Date('2026-12-01T00:00:00.000Z') },
  ])('membaca $bentuk', ({ value }) => {
    // Arrange
    const raw = value;

    // Act
    const date = toDateValue(raw);

    // Assert
    expect(date).toEqual(expected);
  });
});
