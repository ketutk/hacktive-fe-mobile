import { screen, userEvent, waitFor } from '@testing-library/react-native';
import SubsyncDashboard from '../../../app/subsync/(tabs)/index';
import { ApiError } from '../../api/errors';
import { repos } from '../../data';
import { setScenario } from '../../mocks/store';
import { mutateState, startMockApp, stopMockApp } from '../../test-utils/mock-app';
import { renderWithProviders } from '../../test-utils/render';
import { router } from '../../test-utils/router';

jest.mock('expo-router', () => jest.requireActual('../../test-utils/router').expoRouterMock);

const button = (name: string) => screen.getByRole('button', { name });
const offline = () => new ApiError(500, 'INTERNAL_SERVER_ERROR', 'x');

async function open() {
  await renderWithProviders(<SubsyncDashboard />);
  return userEvent.setup();
}

beforeEach(() => startMockApp());
afterEach(stopMockApp);

describe('SubsyncDashboard', () => {
  it('menjumlahkan tagihan bulan ini termasuk biaya admin', async () => {
    // Arrange: Spotify 56.490 + Netflix 188.000
    const total = 'Rp244.490';

    // Act
    await open();

    // Assert
    expect(await screen.findByText(total)).toBeOnTheScreen();
    expect(screen.getByText('Estimasi tagihan Desember')).toBeOnTheScreen();
  });

  it('membuka detail langganan yang diketuk', async () => {
    // Arrange
    const user = await open();

    // Act
    await user.press(await screen.findByRole('button', { name: 'Netflix Standard' }));

    // Assert
    expect(router.push).toHaveBeenCalledWith({ pathname: '/subsync/[mandateId]', params: { mandateId: '2' } });
  });

  it('mengajak menambah langganan pertama saat belum ada mandat', async () => {
    // Arrange
    setScenario('hideMandates', true);
    const user = await open();

    // Act
    await user.press(await screen.findByRole('button', { name: 'Tambah Langganan Pertama' }));

    // Assert
    expect(screen.getByText('Belum ada tagihan rutin')).toBeOnTheScreen();
    expect(router.push).toHaveBeenCalledWith('/subsync/catalog');
  });

  it('tidak menghitung langganan yang sudah dihentikan', async () => {
    // Arrange
    mutateState((d) => {
      d.mandates[0].status = 'TERMINATED';
    });

    // Act
    await open();

    // Assert
    expect(await screen.findByRole('button', { name: 'Netflix Standard' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Spotify Premium' })).not.toBeOnTheScreen();
  });

  it('memberi peringatan tarif naik dengan nominal lama dan baru', async () => {
    // Arrange
    setScenario('priceHike', true);

    // Act
    await open();

    // Assert
    expect(await screen.findByText('Perlu dicek')).toBeOnTheScreen();
    expect(screen.getByText('Rp186.000 → Rp225.000 mulai 28 Des')).toBeOnTheScreen();
  });

  it('memperingatkan saldo kurang sebelum tanggal debet', async () => {
    // Arrange: 22 Des, saldo 200.000 untuk dua tagihan (244.490)
    stopMockApp();
    startMockApp(new Date('2026-12-22T03:00:00.000Z'));
    mutateState((d) => {
      d.transactions = [];
      d.accounts[0].balance = '200000.00';
    });

    // Act
    await open();

    // Assert
    expect(await screen.findByText('Saldo kurang Rp44.490 untuk Netflix Standard 28 Des')).toBeOnTheScreen();
  });

  it('memuat ulang kalender dan mandat dari "Coba lagi"', async () => {
    // Arrange
    jest.spyOn(repos.subscriptions, 'getCalendar').mockRejectedValueOnce(offline());
    jest.spyOn(repos.subscriptions, 'list').mockRejectedValueOnce(offline());
    const user = await open();
    await screen.findByText('Data SubSync gagal dimuat');

    // Act
    await user.press(button('Coba lagi'));

    // Assert
    expect(await screen.findByText('Rp244.490')).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByText('Data SubSync gagal dimuat')).not.toBeOnTheScreen());
  });

  it('tidak menyebut "belum ada tagihan" saat data gagal dimuat', async () => {
    // Arrange
    jest.spyOn(repos.subscriptions, 'getCalendar').mockRejectedValue(offline());
    jest.spyOn(repos.subscriptions, 'list').mockRejectedValue(offline());

    // Act
    await open();

    // Assert
    expect(await screen.findByText('Data SubSync gagal dimuat')).toBeOnTheScreen();
    expect(screen.queryByText('Belum ada tagihan rutin')).not.toBeOnTheScreen();
  });
});
