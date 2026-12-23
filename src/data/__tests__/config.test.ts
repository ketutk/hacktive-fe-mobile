import { DATA_MODULES, resolveMockModules, resolveUseMock } from '../config';

describe('resolveUseMock', () => {
  it.each([undefined, '', 'ya', '1'])('build rilis tidak pernah diam-diam memakai data palsu saat flag = %s', (flag) => {
    // Arrange
    const isDev = false;

    // Act
    const useMock = resolveUseMock(flag, isDev);

    // Assert
    expect(useMock).toBe(false);
  });

  it.each([
    { flag: ' TRUE ', isDev: false, expected: true },
    { flag: 'false', isDev: true, expected: false },
    { flag: undefined, isDev: true, expected: true },
  ])('flag=$flag dev=$isDev menjadi $expected', ({ flag, isDev, expected }) => {
    // Arrange
    const input = [flag, isDev] as const;

    // Act
    const useMock = resolveUseMock(...input);

    // Assert
    expect(useMock).toBe(expected);
  });
});

describe('resolveMockModules', () => {
  it('memakai mock hanya untuk modul yang disebut dan melaporkan yang tidak dikenal', () => {
    // Arrange
    const list = ' Billers, transaksi ,';

    // Act
    const result = resolveMockModules(false, list);

    // Assert
    expect([...result.modules]).toEqual(['billers']);
    expect(result.unknown).toEqual(['transaksi']);
  });

  it.each([
    { kasus: 'auth ikut mock', useMock: false, list: 'auth' },
    { kasus: 'mode mock penuh', useMock: true, list: undefined },
  ])('memakai mock untuk semua modul saat $kasus', ({ useMock, list }) => {
    // Arrange
    const expected = [...DATA_MODULES];

    // Act
    const result = resolveMockModules(useMock, list);

    // Assert
    expect([...result.modules]).toEqual(expected);
  });

  it('tidak memakai mock sama sekali di mode API tanpa daftar', () => {
    // Arrange
    const list = undefined;

    // Act
    const result = resolveMockModules(false, list);

    // Assert
    expect(result.modules.size).toBe(0);
  });
});
