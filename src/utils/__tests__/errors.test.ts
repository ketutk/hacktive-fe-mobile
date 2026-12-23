import { ApiError } from '../../api/errors';
import { errorMessage, isSessionError, isTemporaryError } from '../errors';

describe('errorMessage', () => {
  it('menerjemahkan kode BE yang dikenal ke pesan ramah pengguna', () => {
    // Arrange
    const error = new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');

    // Act
    const result = errorMessage(error);

    // Assert
    expect(result).toBe('Email atau password salah.');
  });

  it('tidak menampilkan pesan mentah BE untuk kode 4xx yang tidak dikenal', () => {
    // Arrange
    const error = new ApiError(418, 'SOMETHING_NEW', 'Raw English message');

    // Act
    const result = errorMessage(error);

    // Assert
    expect(result).toBe('Terjadi kesalahan. Coba lagi.');
  });

  it('menampilkan pesan koneksi untuk status 0', () => {
    // Arrange
    const error = new ApiError(0, 'UNKNOWN_NETWORK', 'socket hang up');

    // Act
    const result = errorMessage(error);

    // Assert
    expect(result).toBe('Tidak bisa terhubung ke server. Periksa koneksimu.');
  });

  it('menampilkan pesan gangguan server untuk kode 5xx yang tidak dikenal', () => {
    // Arrange
    const error = new ApiError(500, 'DB_DOWN', 'connection refused');

    // Act
    const result = errorMessage(error);

    // Assert
    expect(result).toBe('Terjadi gangguan di server. Coba lagi nanti.');
  });

  it('memakai fallback dari pemanggil untuk error yang bukan ApiError', () => {
    // Arrange
    const error = new Error('undefined is not a function');

    // Act
    const result = errorMessage(error, 'Gagal memuat data.');

    // Assert
    expect(result).toBe('Gagal memuat data.');
  });
});

describe('isSessionError', () => {
  it.each(['UNAUTHORIZED', 'INVALID_TOKEN', 'TOKEN_NOT_FOUND', 'TOKEN_EXPIRED', 'TOKEN_REVOKED', 'ACCOUNT_SUSPENDED'])(
    'mengenali %s sebagai error sesi',
    (code) => {
      // Arrange
      const error = new ApiError(401, code, 'session');

      // Act
      const result = isSessionError(error);

      // Assert
      expect(result).toBe(true);
    },
  );

  it('tidak menganggap password salah sebagai error sesi', () => {
    // Arrange
    const error = new ApiError(401, 'INVALID_CREDENTIALS', 'wrong password');

    // Act
    const result = isSessionError(error);

    // Assert
    expect(result).toBe(false);
  });
});

describe('isTemporaryError', () => {
  it.each([
    { status: 0, expected: true },
    { status: 408, expected: true },
    { status: 429, expected: true },
    { status: 500, expected: true },
    { status: 503, expected: true },
    { status: 400, expected: false },
    { status: 401, expected: false },
    { status: 403, expected: false },
    { status: 404, expected: false },
  ])('HTTP $status dianggap gangguan sementara = $expected', ({ status, expected }) => {
    // Arrange
    const error = new ApiError(status, 'X', 'x');

    // Act
    const result = isTemporaryError(error);

    // Assert
    expect(result).toBe(expected);
  });
});
