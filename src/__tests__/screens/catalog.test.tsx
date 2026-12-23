import { screen, userEvent } from '@testing-library/react-native';
import CatalogScreen from '../../../app/subsync/catalog';
import { ApiError } from '../../api/errors';
import { repos } from '../../data';
import { setScenario } from '../../mocks/store';
import { mutateState, startMockApp, stopMockApp } from '../../test-utils/mock-app';
import { renderWithProviders } from '../../test-utils/render';
import { route, router } from '../../test-utils/router';

jest.mock('expo-router', () => jest.requireActual('../../test-utils/router').expoRouterMock);

const biller = (name: string) => screen.findByRole('button', { name });

async function open(params: Record<string, string> = {}) {
  route.params = params;
  await renderWithProviders(<CatalogScreen />);
  return userEvent.setup();
}

beforeEach(() => startMockApp());
afterEach(stopMockApp);

describe('CatalogScreen', () => {
  it('membuka aktivasi untuk layanan yang belum terdaftar', async () => {
    // Arrange
    const user = await open();

    // Act
    await user.press(await biller('PLN Pascabayar'));

    // Assert
    expect(router.push).toHaveBeenCalledWith({ pathname: '/subsync/activate/[billerId]', params: { billerId: '3' } });
  });

  it('membuka langganan yang sudah ada, bukan mendaftar dua kali', async () => {
    // Arrange
    const user = await open();
    await screen.findAllByText('Terdaftar');

    // Act
    await user.press(await biller('Netflix Standard'));

    // Assert
    expect(router.push).toHaveBeenCalledWith({ pathname: '/subsync/[mandateId]', params: { mandateId: '2' } });
  });

  it('bisa mendaftar lagi setelah langganan dihentikan', async () => {
    // Arrange
    mutateState((d) => {
      d.mandates[1].status = 'TERMINATED';
    });
    const user = await open();
    await screen.findAllByText('Terdaftar');

    // Act
    await user.press(await biller('Netflix Standard'));

    // Assert
    expect(router.push).toHaveBeenCalledWith({ pathname: '/subsync/activate/[billerId]', params: { billerId: '2' } });
  });

  it('tidak membuka aktivasi untuk layanan yang sedang perbaikan', async () => {
    // Arrange
    setScenario('maintenanceBiller', true);
    const user = await open();
    await screen.findByText('Sedang perbaikan');

    // Act
    await user.press(await screen.findByRole('button', { name: /Vidio/ }));

    // Assert
    expect(await screen.findByText(/diperkirakan aktif kembali pukul 16\.0\d WIB/)).toBeOnTheScreen();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('hanya menampilkan kategori dari tautan', async () => {
    // Arrange
    const category = 'UTILITIES';

    // Act
    await open({ category });

    // Assert
    expect(await biller('PLN Pascabayar')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Netflix Standard' })).not.toBeOnTheScreen();
  });

  it('menghapus pencarian yang tidak menemukan hasil', async () => {
    // Arrange
    const user = await open();
    await biller('Netflix Standard');
    await user.type(screen.getByLabelText('Cari layanan atau tagihan'), 'zzz');
    await screen.findByText('Tidak ada hasil untuk “zzz”. Coba kata kunci lain.');

    // Act
    await user.press(screen.getByRole('button', { name: 'Hapus pencarian' }));

    // Assert
    expect(await biller('Netflix Standard')).toBeOnTheScreen();
  });

  it('memuat katalog setelah "Coba lagi"', async () => {
    // Arrange
    jest.spyOn(repos.billers, 'list').mockRejectedValueOnce(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'x'));
    const user = await open();
    await screen.findByText('Katalog belum bisa dimuat');

    // Act
    await user.press(screen.getByRole('button', { name: 'Coba lagi' }));

    // Assert
    expect(await biller('Netflix Standard')).toBeOnTheScreen();
  });
});
