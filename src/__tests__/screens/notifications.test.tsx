import { screen, userEvent, waitFor } from '@testing-library/react-native';
import NotificationsScreen from '../../../app/subsync/(tabs)/notifications';
import { ApiError } from '../../api/errors';
import { repos } from '../../data';
import { setScenario } from '../../mocks/store';
import { mutateState, startMockApp, stopMockApp } from '../../test-utils/mock-app';
import { renderWithProviders } from '../../test-utils/render';
import { router } from '../../test-utils/router';

jest.mock('expo-router', () => jest.requireActual('../../test-utils/router').expoRouterMock);

const REMINDER = 'Pengingat debet: Netflix Standard';
const RECEIPT = 'Debet berhasil: Spotify Premium';
const button = (name: string) => screen.getByRole('button', { name });

async function open() {
  await renderWithProviders(<NotificationsScreen />);
  return userEvent.setup();
}

beforeEach(() => startMockApp());
afterEach(stopMockApp);

describe('NotificationsScreen', () => {
  it('membuka langganan terkait dan menandai notifikasi terbaca', async () => {
    // Arrange
    const markRead = jest.spyOn(repos.notifications, 'markRead');
    const user = await open();

    // Act
    await user.press(await screen.findByRole('button', { name: `${REMINDER}. Belum dibaca` }));

    // Assert
    expect(router.push).toHaveBeenCalledWith({ pathname: '/subsync/[mandateId]', params: { mandateId: '2' } });
    expect(markRead).toHaveBeenCalledWith(1);
    expect(await screen.findByRole('button', { name: REMINDER })).toBeOnTheScreen();
  });

  it('membuka struk tanpa menandai ulang notifikasi yang sudah terbaca', async () => {
    // Arrange
    const markRead = jest.spyOn(repos.notifications, 'markRead');
    const user = await open();

    // Act
    await user.press(await screen.findByRole('button', { name: RECEIPT }));

    // Assert
    expect(router.push).toHaveBeenCalledWith({ pathname: '/subsync/receipt/[txId]', params: { txId: '1' } });
    expect(markRead).not.toHaveBeenCalled();
  });

  it('tidak menampilkan notifikasi nasabah lain', async () => {
    // Arrange
    const others = /PLN/;

    // Act
    await open();

    // Assert
    expect(await screen.findByRole('button', { name: RECEIPT })).toBeOnTheScreen();
    expect(screen.queryByText(others)).not.toBeOnTheScreen();
  });

  it('menandai semua terbaca lalu menyembunyikan tombolnya', async () => {
    // Arrange
    const user = await open();

    // Act
    await user.press(await screen.findByRole('button', { name: 'Tandai semua dibaca' }));

    // Assert
    expect(await screen.findByText('Semua notifikasi ditandai dibaca.')).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Tandai semua dibaca' })).not.toBeOnTheScreen());
  });

  it('mengembalikan tanda belum dibaca saat server gagal', async () => {
    // Arrange
    jest.spyOn(repos.notifications, 'markAllRead').mockRejectedValue(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'x'));
    const user = await open();

    // Act
    await user.press(await screen.findByRole('button', { name: 'Tandai semua dibaca' }));

    // Assert
    expect(await screen.findByText('Terjadi gangguan di server. Coba lagi nanti.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: `${REMINDER}. Belum dibaca` })).toBeOnTheScreen();
  });

  it('menyaring notifikasi menurut jenis', async () => {
    // Arrange
    const user = await open();
    await screen.findByRole('button', { name: RECEIPT });

    // Act
    await user.press(screen.getAllByRole('tab').at(-1)!);

    // Assert
    expect(screen.getByRole('button', { name: RECEIPT })).toBeOnTheScreen();
    expect(screen.queryByText(REMINDER)).not.toBeOnTheScreen();
  });

  it('menawarkan jeda hanya untuk kenaikan tarif langganan yang masih aktif', async () => {
    // Arrange
    setScenario('priceHike', true);
    mutateState((d) => {
      d.mandates[1].status = 'PAUSED';
    });

    // Act
    await open();

    // Assert
    expect(await screen.findByRole('button', { name: 'Lihat rincian' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Jeda' })).not.toBeOnTheScreen();
  });

  it('menampilkan keadaan kosong', async () => {
    // Arrange
    mutateState((d) => {
      d.notifications = [];
    });

    // Act
    await open();

    // Assert
    expect(await screen.findByText('Tidak ada notifikasi')).toBeOnTheScreen();
  });

  it('memuat notifikasi setelah "Coba lagi"', async () => {
    // Arrange
    jest.spyOn(repos.notifications, 'list').mockRejectedValueOnce(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'x'));
    const user = await open();
    await screen.findByText('Notifikasi belum bisa dimuat');

    // Act
    await user.press(button('Coba lagi'));

    // Assert
    expect(await screen.findByRole('button', { name: RECEIPT })).toBeOnTheScreen();
  });
});
