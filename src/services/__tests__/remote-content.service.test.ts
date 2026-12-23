import type { RawContentDoc } from '../../features/content/types';
import { NOW } from '../../test-utils/fixtures';
import { ContentTimeoutError, createRemoteContentService, type RemoteContentSource } from '../remote-content.service';

const DOC: RawContentDoc = { id: 'a', data: { schemaVersion: 1, order: 1, active: true, question: 'Q', answer: 'A' } };
const PARSED = [{ id: 'a', question: 'Q', answer: 'A' }];

function setup(list: RemoteContentSource['list'] = async () => [DOC]) {
  const source = { list: jest.fn(list) };
  const onError = jest.fn();
  const time = { ms: 0 };
  const service = createRemoteContentService({ getSource: () => source, now: () => NOW, clock: () => time.ms, timeoutMs: 5, ttlMs: 1000, onError });
  return { service, source, onError, time };
}

describe('createRemoteContentService', () => {
  it('memuat konten valid dan menyimpannya', async () => {
    // Arrange
    const { service, source } = setup();

    // Act
    const content = await service.load('helpFaq');

    // Assert
    expect(content).toEqual(PARSED);
    expect(service.peek('helpFaq')).toEqual(PARSED);
    expect(source.list).toHaveBeenCalledWith('help_faq', 20);
  });

  it('memakai konten bawaan saat sumber terlalu lambat', async () => {
    // Arrange
    const { service, onError } = setup(() => new Promise(() => {}));

    // Act
    const content = await service.load('helpFaq');

    // Assert
    expect(content).toBeNull();
    expect(onError).toHaveBeenCalledWith('helpFaq', expect.any(ContentTimeoutError));
  });

  it.each([
    { kasus: 'gagal', list: () => Promise.reject(new Error('offline')) },
    { kasus: 'mengembalikan bentuk yang salah', list: async () => ({ docs: [] }) as never },
    { kasus: 'berisi dokumen rusak', list: async () => [{ id: 'a', data: {} }] },
  ])('memakai konten bawaan saat sumber $kasus', async ({ list }) => {
    // Arrange
    const { service } = setup(list);

    // Act
    const content = await service.load('helpFaq');

    // Assert
    expect(content).toBeNull();
    expect(service.peek('helpFaq')).toBeNull();
  });

  it('menggabungkan permintaan yang berjalan bersamaan', async () => {
    // Arrange
    const { service, source } = setup();

    // Act
    await Promise.all([service.load('helpFaq'), service.load('helpFaq')]);

    // Assert
    expect(source.list).toHaveBeenCalledTimes(1);
  });

  it.each([
    { umur: 999, panggilan: 1 },
    { umur: 1000, panggilan: 2 },
  ])('cache berumur $umur ms menghasilkan $panggilan permintaan', async ({ umur, panggilan }) => {
    // Arrange
    const { service, source, time } = setup();
    await service.load('helpFaq');
    time.ms = umur;

    // Act
    await service.load('helpFaq');

    // Assert
    expect(source.list).toHaveBeenCalledTimes(panggilan);
  });

  it('mencoba lagi setelah kegagalan, tidak menyimpan kegagalannya', async () => {
    // Arrange
    const { service, source } = setup();
    source.list.mockRejectedValueOnce(new Error('offline'));
    await service.load('helpFaq');

    // Act
    const content = await service.load('helpFaq');

    // Assert
    expect(content).toEqual(PARSED);
  });

  it('tidak menghubungi jaringan saat fitur mati', async () => {
    // Arrange
    const service = createRemoteContentService({ getSource: () => null, now: () => NOW });

    // Act
    const content = await service.load('loginBanners');

    // Assert
    expect(content).toBeNull();
  });
});
