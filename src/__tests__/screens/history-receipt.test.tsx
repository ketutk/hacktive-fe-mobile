import { screen, userEvent } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import HistoryScreen from '../../../app/subsync/history';
import ReceiptScreen from '../../../app/subsync/receipt/[txId]';
import { ApiError } from '../../api/errors';
import { repos } from '../../data';
import { setScenario } from '../../mocks/store';
import { mutateState, startMockApp, stopMockApp } from '../../test-utils/mock-app';
import { renderWithProviders } from '../../test-utils/render';
import { route, router } from '../../test-utils/router';

jest.mock('expo-router', () => jest.requireActual('../../test-utils/router').expoRouterMock);
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));

const button = (name: string) => screen.getByRole('button', { name });

async function openHistory(params: Record<string, string> = {}) {
  route.params = params;
  await renderWithProviders(<HistoryScreen />);
  return userEvent.setup();
}
async function openReceipt(txId: string) {
  route.params = { txId };
  await renderWithProviders(<ReceiptScreen />);
  return userEvent.setup();
}

beforeEach(() => startMockApp());
afterEach(stopMockApp);

describe('HistoryScreen', () => {
  it('membuka struk transaksi yang diketuk', async () => {
    // Arrange
    const user = await openHistory();

    // Act
    await user.press(await screen.findByRole('button', { name: /Spotify Premium/ }));

    // Assert
    expect(screen.getByText('Rp56.490')).toBeOnTheScreen();
    expect(router.push).toHaveBeenCalledWith({ pathname: '/subsync/receipt/[txId]', params: { txId: '1' } });
  });

  it('hanya meminta transaksi langganan dari parameter rute', async () => {
    // Arrange
    const list = jest.spyOn(repos.transactions, 'list');

    // Act
    await openHistory({ mandateId: '2' });

    // Assert
    expect(await screen.findByText('Belum ada transaksi')).toBeOnTheScreen();
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ mandateId: 2 }));
  });

  it('menyaring transaksi yang gagal', async () => {
    // Arrange
    setScenario('failedDebit', true);
    const user = await openHistory();

    // Act
    await user.press(screen.getByRole('tab', { name: 'Gagal' }));

    // Assert
    expect(await screen.findByText('Gagal — Saldo tidak cukup')).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: /Spotify Premium/ })).toHaveLength(1);
  });

  it('memuat riwayat setelah "Coba lagi"', async () => {
    // Arrange
    jest.spyOn(repos.transactions, 'list').mockRejectedValueOnce(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'x'));
    const user = await openHistory();
    await screen.findByText('Riwayat belum bisa dimuat');

    // Act
    await user.press(button('Coba lagi'));

    // Assert
    expect(await screen.findByText('Rp56.490')).toBeOnTheScreen();
  });
});

describe('ReceiptScreen', () => {
  it('menampilkan rincian dan total debet transaksi berhasil', async () => {
    // Arrange
    const txId = '1';

    // Act
    await openReceipt(txId);

    // Assert
    expect(await screen.findByText('Pembayaran Berhasil')).toBeOnTheScreen();
    expect(screen.getByText('Rp54.990')).toBeOnTheScreen();
    expect(screen.getByText('Rp1.500')).toBeOnTheScreen();
    expect(screen.getByText('Total debet')).toBeOnTheScreen();
    expect(screen.queryByText('Alasan gagal')).not.toBeOnTheScreen();
  });

  it('menampilkan alasan tanpa total debet untuk transaksi gagal', async () => {
    // Arrange
    setScenario('failedDebit', true);

    // Act
    await openReceipt('2001');

    // Assert
    expect(await screen.findByText(/Pembayaran Gagal/)).toBeOnTheScreen();
    expect(screen.getByText('Saldo tidak cukup')).toBeOnTheScreen();
    expect(screen.queryByText('Total debet')).not.toBeOnTheScreen();
    expect(screen.queryByText('Rp56.490')).not.toBeOnTheScreen();
  });

  it('tidak menampilkan kunci idempotensi yang bersifat teknis', async () => {
    // Arrange
    mutateState((d) => {
      d.transactions[0].idempotencyKey = 'kunci-teknis';
    });

    // Act
    await openReceipt('1');

    // Assert
    expect(await screen.findByText('Pembayaran Berhasil')).toBeOnTheScreen();
    expect(screen.queryByText(/kunci-teknis/)).not.toBeOnTheScreen();
  });

  it('tidak menampilkan struk milik nasabah lain', async () => {
    // Arrange: transaksi 2 milik Ratna
    const othersReceipt = '2';

    // Act
    await openReceipt(othersReceipt);

    // Assert
    expect(await screen.findByText('Struk belum bisa dimuat')).toBeOnTheScreen();
    expect(screen.queryByText(/PLN/)).not.toBeOnTheScreen();
  });

  it('menampilkan error untuk tautan yang rusak', async () => {
    // Arrange
    const broken = 'abc';

    // Act
    await openReceipt(broken);

    // Assert
    expect(screen.getByText('Tautan struk tidak valid. Buka dari riwayat transaksi.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Bagikan' })).not.toBeOnTheScreen();
  });

  it('menyalin ringkasan struk', async () => {
    // Arrange
    const user = await openReceipt('1');
    await user.press(await screen.findByRole('button', { name: 'Bagikan' }));

    // Act
    await user.press(button('Salin ringkasan'));

    // Assert
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(expect.stringContaining('Total debet: Rp56.490'));
    expect(screen.getByText('Ringkasan struk disalin.')).toBeOnTheScreen();
  });
});
