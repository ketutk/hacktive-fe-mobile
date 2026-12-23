import { render, screen, userEvent } from '@testing-library/react-native';
import { ApiError } from '../../../api/errors';
import { Text } from '../../atoms/Text';
import { QueryContent, queryPhase, type QueryLike } from '../QueryContent';

const query = (o: Partial<QueryLike<string[]>> = {}): QueryLike<string[]> => ({ data: undefined, isLoading: false, isError: false, error: null, refetch: jest.fn(), ...o });
const failure = new ApiError(500, 'INTERNAL_SERVER_ERROR', 'x');

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('queryPhase', () => {
  it.each([
    { kasus: 'gagal tanpa data', q: query({ isError: true }), expected: 'error' },
    { kasus: 'gagal memuat ulang, data lama ada', q: query({ isError: true, data: ['a'] }), expected: 'ready' },
    { kasus: 'belum berjalan', q: query(), expected: 'loading' },
    { kasus: 'data kosong', q: query({ data: [] }), expected: 'empty' },
  ])('$kasus menghasilkan $expected', ({ q, expected }) => {
    // Arrange
    const isEmpty = (d: string[]) => d.length === 0;

    // Act
    const phase = queryPhase(q, isEmpty);

    // Assert
    expect(phase).toBe(expected);
  });
});

describe('QueryContent', () => {
  const show = (q: QueryLike<string[]>) =>
    render(
      <QueryContent query={q} errorTitle="Gagal memuat" isEmpty={(d) => d.length === 0} empty={{ title: 'Kosong' }}>
        {(d) => <Text>{d.join()}</Text>}
      </QueryContent>
    );

  it('mempertahankan data lama saat memuat ulang gagal', async () => {
    // Arrange
    const q = query({ data: ['lama'], isError: true, error: failure });

    // Act
    await show(q);

    // Assert
    expect(screen.getByText('lama')).toBeOnTheScreen();
    expect(screen.queryByText('Gagal memuat')).not.toBeOnTheScreen();
  });

  it('"Coba lagi" memuat ulang query', async () => {
    // Arrange
    const q = query({ isError: true, error: failure });
    await show(q);

    // Act
    await userEvent.setup().press(screen.getByRole('button', { name: 'Coba lagi' }));

    // Assert
    expect(q.refetch).toHaveBeenCalledTimes(1);
  });

  it('tidak menumpuk banner saat sesi berakhir, karena sudah ada sheet sendiri', async () => {
    // Arrange
    const q = query({ isError: true, error: new ApiError(401, 'TOKEN_EXPIRED', 'x') });

    // Act
    await show(q);

    // Assert
    expect(screen.queryByText('Gagal memuat')).not.toBeOnTheScreen();
  });
});
