import { locateUser, type Fix, type LocationApi } from '../locate';

const FIX: Fix = { latitude: -6.17, longitude: 106.82, accuracy: 20 };
const POSITION = { latitude: -6.17, longitude: 106.82 };

const makeApi = (o: Partial<LocationApi> = {}): jest.Mocked<LocationApi> =>
  ({
    requestPermission: jest.fn(async () => ({ granted: true, canAskAgain: true, precise: true })),
    servicesEnabled: jest.fn(async () => true),
    lastKnown: jest.fn(async () => null),
    current: jest.fn(async () => FIX),
    ...o,
  }) as jest.Mocked<LocationApi>;

const never = () => new Promise<never>(() => {});

describe('locateUser', () => {
  it.each([true, false])('berhenti saat izin ditolak (canAskAgain=%s)', async (canAskAgain) => {
    // Arrange
    const api = makeApi({ requestPermission: async () => ({ granted: false, canAskAgain, precise: false }) });

    // Act
    const result = await locateUser(api);

    // Assert
    expect(result).toEqual({ status: 'denied', canAskAgain });
    expect(api.current).not.toHaveBeenCalled();
  });

  it('melaporkan layanan lokasi yang mati', async () => {
    // Arrange
    const api = makeApi({ servicesEnabled: async () => false });

    // Act
    const result = await locateUser(api);

    // Assert
    expect(result).toEqual({ status: 'off' });
  });

  it('memakai posisi terakhir yang akurat tanpa menyalakan GPS', async () => {
    // Arrange
    const api = makeApi({ lastKnown: jest.fn(async () => FIX) });

    // Act
    const result = await locateUser(api);

    // Assert
    expect(result).toEqual({ status: 'ok', position: POSITION, approximate: false });
    expect(api.current).not.toHaveBeenCalled();
  });

  it('mencari posisi baru saat diminta "Perbarui lokasi"', async () => {
    // Arrange
    const api = makeApi({ lastKnown: jest.fn(async () => ({ ...FIX, latitude: -7 })) });

    // Act
    const result = await locateUser(api, { fresh: true });

    // Assert
    expect(result).toMatchObject({ status: 'ok', position: POSITION });
  });

  it.each([
    { accuracy: 1000, approximate: false },
    { accuracy: 1001, approximate: true },
    { accuracy: null, approximate: false },
  ])('akurasi $accuracy m dianggap perkiraan = $approximate', async ({ accuracy, approximate }) => {
    // Arrange
    const api = makeApi({ current: async () => ({ ...FIX, accuracy }) });

    // Act
    const result = await locateUser(api);

    // Assert
    expect(result).toMatchObject({ status: 'ok', approximate });
  });

  it('memakai posisi terakhir yang kasar saat GPS gagal', async () => {
    // Arrange
    const lastKnown = jest.fn(async (maxErrorM?: number) => (maxErrorM === undefined ? { ...FIX, accuracy: 3000 } : null));
    const api = makeApi({ lastKnown, current: () => Promise.reject(new Error('no signal')) });

    // Act
    const result = await locateUser(api);

    // Assert
    expect(result).toEqual({ status: 'ok', position: POSITION, approximate: true });
  });

  it('menyerah setelah batas waktu saat GPS tidak pernah menjawab', async () => {
    // Arrange
    const api = makeApi({ current: never });

    // Act
    const result = await locateUser(api, { timeoutMs: 5 });

    // Assert
    expect(result).toEqual({ status: 'failed' });
  });

  it('tidak melempar error saat API lokasi rusak', async () => {
    // Arrange
    const api = makeApi({ requestPermission: () => Promise.reject(new Error('x')) });

    // Act
    const result = await locateUser(api);

    // Assert
    expect(result).toEqual({ status: 'failed' });
  });
});
