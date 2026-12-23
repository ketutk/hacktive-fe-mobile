import { readFirebaseConfig, resolveRemoteContentEnabled } from '../config';

describe('readFirebaseConfig', () => {
  it.each([{ apiKey: 'k', projectId: 'p' }, { apiKey: ' ', projectId: 'p', appId: 'a' }, {}])('menganggap fitur mati saat konfigurasi tidak lengkap (%#)', (env) => {
    // Arrange
    const incomplete = env;

    // Act
    const config = readFirebaseConfig(incomplete);

    // Assert
    expect(config).toBeNull();
  });
});

describe('resolveRemoteContentEnabled', () => {
  it.each([
    { flag: 'false', useMock: false, hasConfig: true, expected: false },
    { flag: 'true', useMock: true, hasConfig: true, expected: true },
    { flag: 'true', useMock: false, hasConfig: false, expected: false },
    { flag: undefined, useMock: true, hasConfig: true, expected: false },
    { flag: undefined, useMock: false, hasConfig: true, expected: true },
  ])('flag=$flag mock=$useMock config=$hasConfig menjadi $expected', ({ flag, useMock, hasConfig, expected }) => {
    // Arrange
    const input = [flag, useMock, hasConfig] as const;

    // Act
    const enabled = resolveRemoteContentEnabled(...input);

    // Assert
    expect(enabled).toBe(expected);
  });
});
