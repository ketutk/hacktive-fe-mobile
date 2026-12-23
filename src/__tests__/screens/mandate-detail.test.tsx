import { screen, userEvent } from '@testing-library/react-native';
import MandateDetailScreen from '../../../app/subsync/[mandateId]';
import { ApiError } from '../../api/errors';
import { repos } from '../../data';
import { setScenario } from '../../mocks/store';
import { mutateState, startMockApp, stopMockApp } from '../../test-utils/mock-app';
import { renderWithProviders } from '../../test-utils/render';
import { route, router } from '../../test-utils/router';

jest.mock('expo-router', () => jest.requireActual('../../test-utils/router').expoRouterMock);

const button = (name: string) => screen.getByRole('button', { name });

async function open(mandateId = '2') {
  route.params = { mandateId };
  await renderWithProviders(<MandateDetailScreen />);
  return userEvent.setup();
}
const setStatus = (status: 'PAUSED' | 'TERMINATED') =>
  mutateState((d) => {
    d.mandates[1].status = status;
  });

beforeEach(() => startMockApp());
afterEach(stopMockApp);

describe('MandateDetailScreen: memuat', () => {
  it('menampilkan nominal, jadwal, dan tombol untuk langganan aktif', async () => {
    // Arrange
    const id = '2';

    // Act
    await open(id);

    // Assert
    expect(await screen.findByText('Didebet tiap tgl 28 · berikutnya 28 Des 2026')).toBeOnTheScreen();
    expect(screen.getByText('Rp186.000')).toBeOnTheScreen();
    expect(button('Jeda')).toBeEnabled();
    expect(button('Hentikan Jadwal')).toBeEnabled();
  });

  it('menampilkan error untuk tautan yang rusak tanpa memanggil server', async () => {
    // Arrange
    const getDetail = jest.spyOn(repos.subscriptions, 'getDetail');

    // Act
    await open('abc');

    // Assert
    expect(screen.getByText('Tautan langganan tidak valid. Buka dari daftar langganan.')).toBeOnTheScreen();
    expect(getDetail).not.toHaveBeenCalled();
  });

  it('memuat detail setelah "Coba lagi"', async () => {
    // Arrange
    jest.spyOn(repos.subscriptions, 'getDetail').mockRejectedValueOnce(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'x'));
    const user = await open();
    await screen.findByText('Detail belum bisa dimuat');

    // Act
    await user.press(button('Coba lagi'));

    // Assert
    expect(await screen.findByText('Netflix Standard')).toBeOnTheScreen();
  });

  it('tidak menampilkan langganan milik nasabah lain', async () => {
    // Arrange: mandat 3 milik Ratna
    const othersMandate = '3';

    // Act
    await open(othersMandate);

    // Assert
    expect(await screen.findByText('Detail belum bisa dimuat')).toBeOnTheScreen();
    expect(screen.queryByText('PLN Pascabayar')).not.toBeOnTheScreen();
  });
});

describe('MandateDetailScreen: aksi', () => {
  it('menghentikan autodebet lewat konfirmasi dan memperbarui layar', async () => {
    // Arrange
    const user = await open();
    await user.press(await screen.findByRole('button', { name: 'Hentikan Jadwal' }));

    // Act
    await user.press(button('Ya, Hentikan Jadwal'));

    // Assert
    expect(await screen.findByText('Autodebet dihentikan')).toBeOnTheScreen();
    expect(button('Daftar Ulang')).toBeOnTheScreen();
  });

  it('melanjutkan langganan yang dijeda', async () => {
    // Arrange
    setStatus('PAUSED');
    const user = await open();

    // Act
    await user.press(await screen.findByRole('button', { name: 'Lanjutkan' }));

    // Assert
    expect(await screen.findByText('Netflix Standard dilanjutkan.')).toBeOnTheScreen();
    expect(screen.queryByText('Autodebet dijeda')).not.toBeOnTheScreen();
  });

  it('mengembalikan status dijeda saat server gagal melanjutkan', async () => {
    // Arrange
    setStatus('PAUSED');
    jest.spyOn(repos.subscriptions, 'updateStatus').mockRejectedValue(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'x'));
    const user = await open();

    // Act
    await user.press(await screen.findByRole('button', { name: 'Lanjutkan' }));

    // Assert
    expect(await screen.findByText('Terjadi gangguan di server. Coba lagi nanti.')).toBeOnTheScreen();
    expect(screen.getByText('Autodebet dijeda')).toBeOnTheScreen();
  });

  it('"Daftar Ulang" membawa biller dan ID pelanggan lama', async () => {
    // Arrange
    setStatus('TERMINATED');
    const user = await open();

    // Act
    await user.press(await screen.findByRole('button', { name: 'Daftar Ulang' }));

    // Assert
    expect(router.push).toHaveBeenCalledWith({ pathname: '/subsync/activate/[billerId]', params: { billerId: '2', ref: 'dimas.aditya@gmail.com' } });
  });

  it('menyetujui tarif baru dan menghapus peringatannya', async () => {
    // Arrange
    setScenario('priceHike', true);
    const user = await open();

    // Act
    await user.press(await screen.findByRole('button', { name: 'Tetap Lanjutkan' }));

    // Assert
    expect(await screen.findByText('Tarif baru disetujui. Autodebet tetap berjalan.')).toBeOnTheScreen();
    expect(screen.queryByText(/^Tarif naik/)).not.toBeOnTheScreen();
  });

  it('menampilkan kekurangan saldo dan hanya menawarkan top up saat debet gagal', async () => {
    // Arrange: 27 Des, debet Spotify 25 Des gagal
    stopMockApp();
    startMockApp(new Date('2026-12-27T07:00:00.000Z'));
    mutateState((d) => {
      d.transactions = [];
    });
    setScenario('failedDebit', true);

    // Act
    await open('1');

    // Assert
    expect(await screen.findByText('Saldo tidak mencukupi')).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: 'Top Up / Pindah Saldo Sekarang' })).toBeOnTheScreen();
    expect(screen.getByText('Rp1.900')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Jeda' })).not.toBeOnTheScreen();
  });
});
