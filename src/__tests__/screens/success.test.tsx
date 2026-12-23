import { screen, userEvent } from '@testing-library/react-native';
import SuccessScreen from '../../../app/subsync/success';
import { ApiError } from '../../api/errors';
import { repos } from '../../data';
import { mutateState, startMockApp, stopMockApp } from '../../test-utils/mock-app';
import { renderWithProviders } from '../../test-utils/render';
import { route, router } from '../../test-utils/router';

jest.mock('expo-router', () => jest.requireActual('../../test-utils/router').expoRouterMock);

async function open(params: Record<string, string> = {}) {
  route.params = { mandateId: '2', method: 'BIOMETRIC', verifiedAt: '2026-12-02T07:05:00.000Z', reminder: 'H-5', ...params };
  await renderWithProviders(<SuccessScreen />);
  return userEvent.setup();
}

beforeEach(() => startMockApp());
afterEach(stopMockApp);

describe('SuccessScreen', () => {
  it('menampilkan debet pertama, pengingat, dan waktu verifikasi WIB', async () => {
    // Arrange
    const title = 'Autodebet Netflix aktif!';

    // Act
    await open();

    // Assert
    expect(await screen.findByText(title)).toBeOnTheScreen();
    expect(screen.getByText('28 Des 2026')).toBeOnTheScreen();
    expect(screen.getByText('H-5')).toBeOnTheScreen();
    expect(screen.getByText('Face ID · 2 Des 14.05')).toBeOnTheScreen();
  });

  it('menyebut PIN saat diverifikasi dengan PIN', async () => {
    // Arrange
    const method = 'PIN';

    // Act
    await open({ method });

    // Assert
    expect(await screen.findByText('PIN wondr · 2 Des 14.05')).toBeOnTheScreen();
  });

  it('membuka kalender di tanggal debet pertama', async () => {
    // Arrange
    const user = await open();
    await screen.findByText('Autodebet Netflix aktif!');

    // Act
    await user.press(screen.getByRole('button', { name: 'Lihat di Kalender' }));

    // Assert
    expect(router.dismissTo).toHaveBeenCalledWith({ pathname: '/subsync/calendar', params: { focus: '2026-12-28' } });
  });

  it('tetap menyatakan autodebet aktif saat detailnya gagal dimuat', async () => {
    // Arrange
    jest.spyOn(repos.subscriptions, 'getDetail').mockRejectedValueOnce(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'x'));
    const user = await open();
    await screen.findByText('Mandat berhasil dibuat, tetapi detailnya belum bisa dimuat.');

    // Act
    await user.press(screen.getByRole('button', { name: 'Muat ulang' }));

    // Assert
    expect(await screen.findByText('Autodebet Netflix aktif!')).toBeOnTheScreen();
  });

  it('menawarkan tagihan lain hanya untuk kategori utilitas', async () => {
    // Arrange
    mutateState((d) => {
      d.mandates[1].billerId = 3;
    });
    const user = await open();

    // Act
    await user.press(await screen.findByRole('button', { name: 'Tambah tagihan lain' }));

    // Assert
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/subsync/catalog', params: { category: 'UTILITIES' } });
  });
});
