import { renderHook, waitFor } from '@testing-library/react-native';
import { mutateState, resetMock, setActiveUser, setLatencyScale } from '../../mocks/store';
import { NOW } from '../../test-utils/fixtures';
import { makeWrapper } from '../../test-utils/render';
import { setNowOverride } from '../../utils/clock';
import { repos } from '../../data';
import { useLowFunds } from '../useLowFunds';

/** Data mock: Spotify (tgl 25, Rp56.490) dan Netflix (tgl 28, Rp188.000) dari satu rekening, belum ada yang dibayar bulan ini. */
function seed(now: Date, balance: string) {
  setNowOverride(now);
  resetMock();
  setLatencyScale(0);
  setActiveUser(1);
  mutateState((d) => {
    d.accounts[0].balance = balance;
    d.transactions = [];
  });
}

afterEach(() => {
  setNowOverride(null);
  jest.restoreAllMocks();
});

describe('useLowFunds', () => {
  it('memperhitungkan tagihan sebelumnya dari rekening yang sama', async () => {
    // Arrange: 22 Des, kedua tagihan jatuh dalam 7 hari
    seed(new Date('2026-12-22T03:00:00.000Z'), '200000.00');

    // Act
    const { result } = await renderHook(() => useLowFunds(), { wrapper: makeWrapper() });

    // Assert
    await waitFor(() => expect(result.current).toEqual([{ mandateId: 2, name: 'Netflix Standard', dueDate: '2026-12-28', total: '188000.00', shortfall: '44490.00' }]));
  });

  it('memuat bulan berikutnya saat jendela 7 hari melewati akhir bulan', async () => {
    // Arrange: 30 Des, tagihan berikutnya jatuh 1 Jan
    seed(new Date('2026-12-30T03:00:00.000Z'), '1000.00');
    mutateState((d) => {
      d.mandates[0].billingCycleDay = 1;
    });

    // Act
    const { result } = await renderHook(() => useLowFunds(), { wrapper: makeWrapper() });

    // Assert
    await waitFor(() => expect(result.current.map((a) => a.dueDate)).toEqual(['2027-01-01']));
  });

  it('tidak meminta bulan berikutnya di awal bulan dan tidak memberi peringatan palsu', async () => {
    // Arrange
    seed(NOW, '0.00');
    const calendar = jest.spyOn(repos.subscriptions, 'getCalendar');

    // Act
    const { result } = await renderHook(() => useLowFunds(), { wrapper: makeWrapper() });

    // Assert
    await waitFor(() => expect(calendar).toHaveBeenCalledTimes(1));
    expect(result.current).toEqual([]);
  });
});
