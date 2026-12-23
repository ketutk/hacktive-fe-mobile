import { screen, userEvent } from '@testing-library/react-native';
import CalendarScreen from '../../../app/subsync/(tabs)/calendar';
import { ApiError } from '../../api/errors';
import { repos } from '../../data';
import { setScenario } from '../../mocks/store';
import { mutateState, startMockApp, stopMockApp } from '../../test-utils/mock-app';
import { renderWithProviders } from '../../test-utils/render';
import { route, router } from '../../test-utils/router';

jest.mock('expo-router', () => jest.requireActual('../../test-utils/router').expoRouterMock);

const button = (name: string) => screen.getByRole('button', { name });

async function open(params: Record<string, string> = {}) {
  route.params = params;
  await renderWithProviders(<CalendarScreen />);
  return userEvent.setup();
}

beforeEach(() => startMockApp());
afterEach(stopMockApp);

describe('CalendarScreen', () => {
  it('memilih tanggal tagih terdekat dan menampilkan tagihannya', async () => {
    // Arrange
    const nearest = '25, 1 tagihan';

    // Act
    await open();

    // Assert
    expect(await screen.findByRole('button', { name: nearest })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Spotify Premium' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Netflix Standard' })).not.toBeOnTheScreen();
  });

  it('menampilkan tagihan di tanggal yang diketuk', async () => {
    // Arrange
    const user = await open();

    // Act
    await user.press(await screen.findByRole('button', { name: '28, 1 tagihan' }));

    // Assert
    expect(screen.getByRole('button', { name: 'Netflix Standard' })).toBeOnTheScreen();
    expect(screen.getByText('Didebet 05.15 WIB · pengingat H-3')).toBeOnTheScreen();
  });

  it('membuka bulan dan tanggal dari tautan "Lihat di Kalender"', async () => {
    // Arrange
    const focus = '2027-01-28';

    // Act
    await open({ focus });

    // Assert
    expect(await screen.findByText('Januari 2027')).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: '28, 1 tagihan' })).toBeSelected();
  });

  it('mengabaikan tautan tanggal yang rusak', async () => {
    // Arrange
    const focus = 'besok';

    // Act
    await open({ focus });

    // Assert
    expect(await screen.findByText('Desember 2026')).toBeOnTheScreen();
  });

  it('berpindah tahun saat maju dari Desember', async () => {
    // Arrange
    const user = await open();

    // Act
    await user.press(button('Bulan berikutnya'));

    // Assert
    expect(screen.getByText('Januari 2027')).toBeOnTheScreen();
  });

  it('memindahkan tagihan tanggal 31 ke hari terakhir bulan yang lebih pendek', async () => {
    // Arrange
    mutateState((d) => {
      d.mandates[1].billingCycleDay = 31;
    });

    // Act
    await open({ focus: '2027-02-28' });

    // Assert
    expect(await screen.findByRole('button', { name: '28, 1 tagihan' })).toBeOnTheScreen();
  });

  it('menandai langganan dijeda sebagai tidak didebet', async () => {
    // Arrange
    mutateState((d) => {
      d.mandates[0].status = 'PAUSED';
    });

    // Act
    await open();

    // Assert
    expect(await screen.findByText('Dijeda · tidak didebet sampai dilanjutkan')).toBeOnTheScreen();
  });

  it('menampilkan keadaan kosong dan ajakan menambah langganan', async () => {
    // Arrange
    setScenario('hideMandates', true);

    // Act
    await open();

    // Assert
    expect(await screen.findByText('Belum ada tagihan rutin')).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: 'Tambah Langganan Pertama' })).toBeOnTheScreen();
  });

  it('memuat kalender setelah "Coba lagi"', async () => {
    // Arrange
    jest.spyOn(repos.subscriptions, 'getCalendar').mockRejectedValueOnce(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'x'));
    const user = await open();
    await screen.findByText('Kalender gagal dimuat');

    // Act
    await user.press(button('Coba lagi'));

    // Assert
    expect(await screen.findByRole('button', { name: '25, 1 tagihan' })).toBeOnTheScreen();
  });

  it('kembali ke SubSync', async () => {
    // Arrange
    const user = await open();

    // Act
    await user.press(button('Kembali'));

    // Assert
    expect(router.replace).toHaveBeenCalledWith('/subsync');
  });
});
