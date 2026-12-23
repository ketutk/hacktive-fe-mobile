import { NOW } from '../../../test-utils/fixtures';
import { CONTENT_MAX_ITEMS, parseContent, selectVisible } from '../select';

const item = (id: string, o: { order?: number; active?: boolean; startAt?: Date; endAt?: Date } = {}) => ({ id, order: 1, active: true, ...o });
const minutes = (n: number) => new Date(NOW.getTime() + n * 60_000);
const faq = (id: string, o = {}) => ({ id, data: { schemaVersion: 1, order: 1, active: true, question: 'Q', answer: 'A', ...o } });

describe('selectVisible', () => {
  it.each([
    { kasus: 'nonaktif', o: { active: false }, tampil: false },
    { kasus: 'belum mulai', o: { startAt: minutes(1) }, tampil: false },
    { kasus: 'sudah berakhir', o: { endAt: minutes(-1) }, tampil: false },
    { kasus: 'tepat saat mulai', o: { startAt: NOW }, tampil: true },
    { kasus: 'tepat saat berakhir', o: { endAt: NOW }, tampil: false },
    { kasus: 'tanpa batas waktu', o: {}, tampil: true },
  ])('konten $kasus tampil = $tampil', ({ o, tampil }) => {
    // Arrange
    const items = [item('a', o)];

    // Act
    const shown = selectVisible(items, NOW, 5);

    // Assert
    expect(shown).toHaveLength(tampil ? 1 : 0);
  });

  it('mengurutkan menurut order lalu id, dan membuang kolom penjadwalan', () => {
    // Arrange
    const items = [item('c', { order: 2 }), item('b'), item('a')];

    // Act
    const shown = selectVisible(items, NOW, 5);

    // Assert
    expect(shown).toEqual([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
  });

  it('membatasi jumlah setelah diurutkan', () => {
    // Arrange
    const items = [item('c', { order: 3 }), item('a', { order: 1 }), item('b', { order: 2 })];

    // Act
    const shown = selectVisible(items, NOW, 2);

    // Assert
    expect(shown.map((i) => i.id)).toEqual(['a', 'b']);
  });
});

describe('parseContent', () => {
  it('memakai dokumen yang valid dan melewatkan yang rusak', () => {
    // Arrange
    const docs = [faq('rusak', { question: 42 }), faq('baik')];

    // Act
    const content = parseContent('helpFaq', docs, NOW);

    // Assert
    expect(content).toEqual([{ id: 'baik', question: 'Q', answer: 'A' }]);
  });

  it.each([{ docs: [] }, { docs: [faq('x', { active: false })] }])('mengembalikan null supaya konten bawaan dipakai (%#)', ({ docs }) => {
    // Arrange
    const raw = docs;

    // Act
    const content = parseContent('helpFaq', raw, NOW);

    // Assert
    expect(content).toBeNull();
  });

  it('membatasi jumlah kontak', () => {
    // Arrange
    const docs = Array.from({ length: 9 }, (_, i) => ({ id: `k${i}`, data: { schemaVersion: 1, order: i, active: true, label: 'BNI', type: 'phone', value: '1500046' } }));

    // Act
    const content = parseContent('helpContacts', docs, NOW);

    // Assert
    expect(content).toHaveLength(CONTENT_MAX_ITEMS.helpContacts);
  });
});
