import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';

type Reply = { status: number; data?: unknown; headers?: Record<string, string> };
type Handler = (config: InternalAxiosRequestConfig) => Reply | Promise<Reply>;

const ok = (data: unknown): Reply => ({ status: 200, data: { success: true, message: 'OK', data } });
const fail = (status: number, code: string, extra: object = {}): Reply => ({ status, data: { success: false, error: { code, message: code, ...extra } } });
const bearer = (config: InternalAxiosRequestConfig) => config.headers.Authorization as string | undefined;

/**
 * `client.ts` menyimpan refresh yang sedang berjalan di level modul dan `refreshClient` tidak diekspor,
 * jadi modul dimuat ulang tiap test dengan adapter palsu yang diwarisi semua instance axios.
 */
async function setup(handler: Handler, tokens: { access: string; refresh: string } | null = { access: 'lama', refresh: 'r1' }) {
  jest.resetModules();
  const axios = jest.requireActual<typeof import('axios')>('axios');
  const requests: InternalAxiosRequestConfig[] = [];
  axios.default.defaults.adapter = async (config) => {
    requests.push(config);
    const reply = await handler(config);
    const response = { ...reply, statusText: '', headers: reply.headers ?? {}, config } as AxiosResponse;
    if (reply.status >= 200 && reply.status < 300) return response;
    throw new axios.AxiosError(`HTTP ${reply.status}`, 'ERR_BAD_RESPONSE', config, {}, response);
  };
  const { tokenStorage } = jest.requireActual<typeof import('../../services/token-storage')>('../../services/token-storage');
  const { setOnSessionExpiredHandler } = jest.requireActual<typeof import('../session')>('../session');
  const client = jest.requireActual<typeof import('../client')>('../client');
  const onExpired = jest.fn();
  setOnSessionExpiredHandler(onExpired);
  if (tokens) await tokenStorage.setTokens(tokens.access, tokens.refresh);
  const to = (path: string) => requests.filter((r) => r.url === path);
  return { ...client, AxiosError: axios.AxiosError, tokenStorage, onExpired, requests, to };
}

/** Server yang hanya menerima access token `baru`, dan menukar refresh token `r1` tepat satu kali. */
function expiringServer(): Handler {
  let refreshes = 0;
  return (config) => {
    if (config.url === '/auth/refresh') {
      refreshes += 1;
      return refreshes === 1 ? ok({ accessToken: 'baru', refreshToken: 'r2' }) : fail(401, 'TOKEN_REVOKED');
    }
    return bearer(config) === 'Bearer baru' ? ok({ url: config.url }) : fail(401, 'TOKEN_EXPIRED');
  };
}

describe('apiClient: header permintaan', () => {
  it('menyertakan Bearer token dan x-request-id', async () => {
    // Arrange
    const { apiClient, requests } = await setup(() => ok(null));

    // Act
    await apiClient.get('/accounts/me');

    // Assert
    expect(bearer(requests[0])).toBe('Bearer lama');
    expect(requests[0].headers['x-request-id']).toEqual(expect.any(String));
  });

  it('tidak mengirim Authorization saat belum ada sesi', async () => {
    // Arrange
    const { apiClient, requests } = await setup(() => ok(null), null);

    // Act
    await apiClient.post('/auth/customer/login', {});

    // Assert
    expect(bearer(requests[0])).toBeUndefined();
  });
});

describe('apiClient: header dari pemanggil', () => {
  it('tidak menimpa token dan ID permintaan yang diberikan pemanggil', async () => {
    // Arrange
    const { apiClient, requests } = await setup(() => ok(null));

    // Act
    await apiClient.get('/accounts/me', { headers: { Authorization: 'Bearer khusus', 'x-request-id': 'req-1' } });

    // Assert
    expect(bearer(requests[0])).toBe('Bearer khusus');
    expect(requests[0].headers['x-request-id']).toBe('req-1');
  });
});

describe('apiClient: jawaban di luar kontrak', () => {
  it('melempar UNKNOWN_ERROR dan mempertahankan sesi saat proxy menjawab HTML', async () => {
    // Arrange
    const { apiClient, tokenStorage, onExpired } = await setup(() => ({ status: 502, data: '<html>Bad Gateway</html>' }));

    // Act
    const attempt = apiClient.get('/accounts/me');

    // Assert
    await expect(attempt).rejects.toMatchObject({ status: 502, code: 'UNKNOWN_ERROR' });
    expect(await tokenStorage.getRefreshToken()).toBe('r1');
    expect(onExpired).not.toHaveBeenCalled();
  });

  it('tidak memperbarui token untuk permintaan yang meminta dilewati', async () => {
    // Arrange
    const { apiClient, to } = await setup(() => fail(401, 'TOKEN_EXPIRED'));

    // Act
    const attempt = apiClient.get('/accounts/me', { _skipAuthRefresh: true } as object);

    // Assert
    await expect(attempt).rejects.toMatchObject({ code: 'TOKEN_EXPIRED' });
    expect(to('/auth/refresh')).toHaveLength(0);
  });
});

describe('apiClient: pembaruan token', () => {
  it('memperbarui token lalu mengulang permintaan saat access token kedaluwarsa', async () => {
    // Arrange
    const { apiClient, tokenStorage, onExpired, to } = await setup(expiringServer());

    // Act
    const res = await apiClient.get('/accounts/me');

    // Assert
    expect(res.data.data).toEqual({ url: '/accounts/me' });
    expect(to('/accounts/me').map(bearer)).toHaveLength(2);
    expect(await tokenStorage.getAccessToken()).toBe('baru');
    expect(await tokenStorage.getRefreshToken()).toBe('r2');
    expect(onExpired).not.toHaveBeenCalled();
  });

  it('hanya sekali memanggil refresh untuk tiga permintaan yang kedaluwarsa bersamaan', async () => {
    // Arrange
    const { apiClient, onExpired, to } = await setup(expiringServer());

    // Act
    const results = await Promise.all(['/a', '/b', '/c'].map((url) => apiClient.get(url)));

    // Assert
    expect(results.map((r) => r.data.data.url)).toEqual(['/a', '/b', '/c']);
    expect(to('/auth/refresh')).toHaveLength(1);
    expect(onExpired).not.toHaveBeenCalled();
  });

  it('tidak mengulang tanpa akhir saat server tetap menolak token baru', async () => {
    // Arrange
    const { apiClient, to } = await setup((c) => (c.url === '/auth/refresh' ? ok({ accessToken: 'baru', refreshToken: 'r2' }) : fail(401, 'TOKEN_EXPIRED')));

    // Act
    const request = apiClient.get('/accounts/me');

    // Assert
    await expect(request).rejects.toMatchObject({ status: 401, code: 'TOKEN_EXPIRED' });
    expect(to('/accounts/me')).toHaveLength(2);
    expect(to('/auth/refresh')).toHaveLength(1);
  });

  it('mempertahankan sesi saat refresh gagal karena koneksi', async () => {
    // Arrange
    const ctx = await setup((c) => {
      if (c.url === '/auth/refresh') throw new ctx.AxiosError('Network Error', 'ERR_NETWORK', c);
      return fail(401, 'TOKEN_EXPIRED');
    });

    // Act
    const request = ctx.apiClient.get('/accounts/me');

    // Assert
    await expect(request).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
    expect(await ctx.tokenStorage.getRefreshToken()).toBe('r1');
    expect(ctx.onExpired).not.toHaveBeenCalled();
  });

  it.each([408, 429, 500, 503])('mempertahankan sesi saat refresh gagal sementara di server (HTTP %d)', async (status) => {
    // Arrange
    const { apiClient, tokenStorage, onExpired } = await setup((c) => (c.url === '/auth/refresh' ? { status } : fail(401, 'TOKEN_EXPIRED')));

    // Act
    const attempt = apiClient.get('/accounts/me');

    // Assert
    await expect(attempt).rejects.toMatchObject({ status });
    expect(await tokenStorage.getRefreshToken()).toBe('r1');
    expect(onExpired).not.toHaveBeenCalled();
  });

  it('memakai sesi yang sama setelah server pulih', async () => {
    // Arrange
    const healthy = expiringServer();
    let down = true;
    const { apiClient, onExpired } = await setup((c) => (down && c.url === '/auth/refresh' ? { status: 503 } : healthy(c)));
    await expect(apiClient.get('/accounts/me')).rejects.toMatchObject({ status: 503 });
    down = false;

    // Act
    const res = await apiClient.get('/accounts/me');

    // Assert
    expect(res.data.data).toEqual({ url: '/accounts/me' });
    expect(onExpired).not.toHaveBeenCalled();
  });

  it('menghapus sesi dan memberi tahu app saat refresh token ditolak', async () => {
    // Arrange
    const { apiClient, tokenStorage, onExpired } = await setup((c) => (c.url === '/auth/refresh' ? fail(401, 'TOKEN_REVOKED') : fail(401, 'TOKEN_EXPIRED')));

    // Act
    const request = apiClient.get('/accounts/me');

    // Assert
    await expect(request).rejects.toMatchObject({ code: 'TOKEN_REVOKED' });
    expect(await tokenStorage.getAccessToken()).toBeNull();
    expect(await tokenStorage.getRefreshToken()).toBeNull();
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it('mengakhiri sesi tanpa memanggil refresh saat refresh token tidak tersimpan', async () => {
    // Arrange
    const { apiClient, tokenStorage, onExpired, to } = await setup(() => fail(401, 'TOKEN_EXPIRED'), { access: 'lama', refresh: '' });

    // Act
    const request = apiClient.get('/accounts/me');

    // Assert
    await expect(request).rejects.toMatchObject({ code: 'TOKEN_NOT_FOUND' });
    expect(to('/auth/refresh')).toHaveLength(0);
    expect(await tokenStorage.getAccessToken()).toBeNull();
    expect(onExpired).toHaveBeenCalledTimes(1);
  });
});

describe('apiClient: sesi tidak sah', () => {
  it.each([
    { status: 403, code: 'ACCOUNT_SUSPENDED' },
    { status: 401, code: 'INVALID_TOKEN' },
    { status: 401, code: 'UNAUTHORIZED' },
    { status: 401, code: 'TOKEN_REVOKED' },
  ])('menghapus sesi saat permintaan bertoken ditolak $code', async ({ status, code }) => {
    // Arrange
    const { apiClient, tokenStorage, onExpired } = await setup(() => fail(status, code));

    // Act
    const request = apiClient.get('/accounts/me');

    // Assert
    await expect(request).rejects.toMatchObject({ status, code });
    expect(await tokenStorage.getRefreshToken()).toBeNull();
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it('tidak menganggap 401 tanpa token (layar login) sebagai sesi berakhir', async () => {
    // Arrange
    const { apiClient, onExpired } = await setup(() => fail(401, 'UNAUTHORIZED'), null);

    // Act
    const request = apiClient.post('/auth/customer/login', {});

    // Assert
    await expect(request).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    expect(onExpired).not.toHaveBeenCalled();
  });

  it('mempertahankan sesi untuk 403 selain akun ditangguhkan', async () => {
    // Arrange
    const { apiClient, tokenStorage, onExpired } = await setup(() => fail(403, 'FORBIDDEN'));

    // Act
    const request = apiClient.get('/accounts/me');

    // Assert
    await expect(request).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(await tokenStorage.getRefreshToken()).toBe('r1');
    expect(onExpired).not.toHaveBeenCalled();
  });
});

describe('apiClient: bentuk error', () => {
  it.each([
    { kejadian: 'melewati batas waktu', axiosCode: 'ECONNABORTED', expected: 'NETWORK_TIMEOUT' },
    { kejadian: 'tidak ada respons', axiosCode: 'ERR_NETWORK', expected: 'NETWORK_ERROR' },
  ])('memberi kode $expected saat $kejadian', async ({ axiosCode, expected }) => {
    // Arrange
    const ctx = await setup((c) => {
      throw new ctx.AxiosError('gagal', axiosCode, c);
    });

    // Act
    const request = ctx.apiClient.get('/accounts/me');

    // Assert
    await expect(request).rejects.toMatchObject({ name: 'ApiError', status: 0, code: expected });
  });

  it('meneruskan detail validasi dan ID permintaan dari server', async () => {
    // Arrange
    const details = [{ field: 'daysBefore', reason: 'invalid' }];
    const { apiClient } = await setup(() => fail(400, 'VALIDATION_ERROR', { details, requestId: 'req-9' }));

    // Act
    const request = apiClient.put('/notifications/preferences', {});

    // Assert
    await expect(request).rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR', details, requestId: 'req-9' });
  });

  it('memakai ID permintaan dari header saat body tidak memuatnya', async () => {
    // Arrange
    const { apiClient } = await setup(() => ({ status: 502, data: '<html>Bad Gateway</html>', headers: { 'x-request-id': 'hdr-1' } }));

    // Act
    const request = apiClient.get('/accounts/me');

    // Assert
    await expect(request).rejects.toMatchObject({ status: 502, code: 'UNKNOWN_ERROR', requestId: 'hdr-1' });
  });
});

describe('checkBackendHealth', () => {
  it('mengembalikan isi envelope dari /health', async () => {
    // Arrange
    const { checkBackendHealth } = await setup(() => ok({ status: 'ok', database: 'connected' }));

    // Act
    const health = await checkBackendHealth();

    // Assert
    expect(health).toEqual({ status: 'ok', database: 'connected' });
  });

  it('melempar ApiError saat server tidak terjangkau', async () => {
    // Arrange
    const ctx = await setup((c) => {
      throw new ctx.AxiosError('gagal', 'ERR_NETWORK', c);
    });

    // Act
    const health = ctx.checkBackendHealth();

    // Assert
    await expect(health).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });
});

describe('apiClient: kegagalan tanpa isi standar', () => {
  it('melaporkan batas waktu /health sebagai NETWORK_TIMEOUT', async () => {
    // Arrange
    const ctx = await setup((c) => {
      throw new ctx.AxiosError('lambat', 'ECONNABORTED', c);
    });

    // Act
    const attempt = ctx.checkBackendHealth();

    // Assert
    await expect(attempt).rejects.toMatchObject({ status: 0, code: 'NETWORK_TIMEOUT' });
  });

  it('mengakhiri sesi saat refresh token ditolak (401) tanpa kode error', async () => {
    // Arrange
    const { apiClient, tokenStorage, onExpired } = await setup((c) => (c.url === '/auth/refresh' ? { status: 401 } : fail(401, 'TOKEN_EXPIRED')));

    // Act
    const attempt = apiClient.get('/accounts/me');

    // Assert
    await expect(attempt).rejects.toMatchObject({ status: 401, code: 'REFRESH_FAILED' });
    expect(await tokenStorage.getRefreshToken()).toBeNull();
    expect(onExpired).toHaveBeenCalledTimes(1);
  });
});
