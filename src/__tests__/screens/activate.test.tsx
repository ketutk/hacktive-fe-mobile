import { act, screen, userEvent } from '@testing-library/react-native';
import ActivateScreen from '../../../app/subsync/activate/[billerId]';
import { ApiError } from '../../api/errors';
import { repos } from '../../data';
import { setScenario } from '../../mocks/store';
import { biometricGate } from '../../services/biometric-gate';
import { mutateState, startMockApp, stopMockApp } from '../../test-utils/mock-app';
import { renderWithProviders } from '../../test-utils/render';
import { route, router } from '../../test-utils/router';

jest.mock('expo-router', () => jest.requireActual('../../test-utils/router').expoRouterMock);

const EMAIL = 'baru@gmail.com';
const AGREE = 'Saya memberi kuasa BNI mendebet rekening ini setiap bulan sesuai tagihan.';
const auth = { deviceId: 'd', challenge: 'c', signature: 's' };
const button = (name: string) => screen.getByRole('button', { name });

async function open(billerId = '2') {
  route.params = { billerId };
  await renderWithProviders(<ActivateScreen />);
  return userEvent.setup();
}

/** Netflix: isi email, lalu cek tagihan. */
async function check(user: ReturnType<typeof userEvent.setup>, ref = EMAIL) {
  await user.type(await screen.findByLabelText('Email akun Netflix'), ref);
  await user.press(button('Cek Tagihan'));
}

async function verify(user: ReturnType<typeof userEvent.setup>) {
  await user.press(await screen.findByRole('checkbox'));
  await user.press(button('Lanjut Verifikasi'));
  await user.press(button('Verifikasi dengan Face ID'));
  await act(async () => jest.advanceTimersByTime(1000));
}

beforeEach(() => {
  startMockApp();
  jest.spyOn(biometricGate, 'isDeviceEnrolled').mockResolvedValue(true);
  jest.spyOn(biometricGate, 'signMandate').mockResolvedValue(auth);
});
afterEach(stopMockApp);

describe('ActivateScreen: cek tagihan', () => {
  it('menolak ID yang formatnya salah sebelum memanggil server', async () => {
    // Arrange
    const inquiry = jest.spyOn(repos.billers, 'inquiry');
    const user = await open();

    // Act
    await user.type(await screen.findByLabelText('Email akun Netflix'), 'bukan-email');

    // Assert
    expect(button('Cek Tagihan')).toBeDisabled();
    expect(inquiry).not.toHaveBeenCalled();
  });

  it('menampilkan nominal, biaya admin, dan total dari hasil cek', async () => {
    // Arrange
    const user = await open();

    // Act
    await check(user);

    // Assert
    expect(await screen.findByText('DIMAS ADITYA')).toBeOnTheScreen();
    expect(screen.getByText('Tiap tgl 28')).toBeOnTheScreen();
    expect(screen.getByText('Rp2.000')).toBeOnTheScreen();
    expect(screen.getByText('Rp188.000')).toBeOnTheScreen();
  });

  it('menawarkan ubah ID saat pelanggan tidak ditemukan', async () => {
    // Arrange
    jest.spyOn(repos.billers, 'inquiry').mockRejectedValue(new ApiError(404, 'CUSTOMER_NOT_FOUND', 'x'));
    const user = await open();

    // Act
    await check(user);

    // Assert
    expect(await screen.findByText('ID tidak terdaftar')).toBeOnTheScreen();
    expect(button('Ubah ID')).toBeOnTheScreen();
  });

  it('memberi tahu bahwa biller yang tidak merespons bukan kesalahan nasabah', async () => {
    // Arrange
    setScenario('billerTimeout', true);
    const user = await open();

    // Act
    await check(user);

    // Assert
    expect(await screen.findByText('Netflix Standard sedang tidak bisa dihubungi')).toBeOnTheScreen();
    expect(screen.getByText(/Ini bukan kesalahan di ID yang kamu isi/)).toBeOnTheScreen();
  });

  it('berhasil saat mencoba lagi setelah biller pulih', async () => {
    // Arrange
    setScenario('billerTimeout', true);
    const user = await open();
    await check(user);
    await screen.findByText('Netflix Standard sedang tidak bisa dihubungi');
    setScenario('billerTimeout', false);

    // Act
    await user.press(button('Coba Hubungkan Ulang'));

    // Assert
    expect(await screen.findByText('Tiap tgl 28')).toBeOnTheScreen();
  });
});

describe('ActivateScreen: persetujuan dan verifikasi', () => {
  it('tidak bisa lanjut sebelum memberi kuasa debet', async () => {
    // Arrange
    const user = await open();

    // Act
    await check(user);

    // Assert
    expect(await screen.findByRole('checkbox', { name: AGREE })).not.toBeChecked();
    expect(button('Lanjut Verifikasi')).toBeDisabled();
  });

  it('membuat mandat sekali dengan rekening, ID, dan tanggal yang benar', async () => {
    // Arrange
    const register = jest.spyOn(repos.subscriptions, 'register');
    const user = await open();
    await check(user);

    // Act
    await verify(user);

    // Assert
    expect(register).toHaveBeenCalledTimes(1);
    expect(register).toHaveBeenCalledWith({ accountId: 1, billerId: 2, customerRefNumber: EMAIL, billingCycleDay: 28, biometricAuth: auth });
    expect(router.replace).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/subsync/success', params: expect.objectContaining({ method: 'BIOMETRIC', reminder: 'H-3' }) }));
  });

  it('mendebet rekening yang dipilih, bukan selalu rekening utama', async () => {
    // Arrange
    setScenario('secondAccount', true);
    const [, second] = await repos.accounts.list();
    const register = jest.spyOn(repos.subscriptions, 'register');
    const user = await open();
    await check(user);
    await user.press((await screen.findAllByRole('radio'))[1]);

    // Act
    await verify(user);

    // Assert
    expect(register).toHaveBeenCalledWith(expect.objectContaining({ accountId: second.accountId }));
  });

  it('tidak membuka layar sukses saat mandat ditolak karena sudah ada', async () => {
    // Arrange: Netflix dengan email ini sudah aktif di data awal
    const user = await open();
    await check(user, 'dimas.aditya@gmail.com');

    // Act
    await verify(user);

    // Assert
    expect(await screen.findByText('Autodebet Netflix Standard sudah aktif')).toBeOnTheScreen();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('"Lihat Langganan" membuka mandat yang sudah ada', async () => {
    // Arrange
    const user = await open();
    await check(user, 'dimas.aditya@gmail.com');
    await verify(user);

    // Act
    await user.press(await screen.findByRole('button', { name: 'Lihat Langganan' }));

    // Assert
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/subsync/[mandateId]', params: { mandateId: '2' } });
  });

  it('kembali ke form dengan pesan error saat server gagal membuat mandat', async () => {
    // Arrange
    jest.spyOn(repos.subscriptions, 'register').mockRejectedValue(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'x'));
    const user = await open();
    await check(user);

    // Act
    await verify(user);

    // Assert
    expect(screen.getByText('Terjadi gangguan di server. Coba lagi nanti.')).toBeOnTheScreen();
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('ActivateScreen: pengingat manual', () => {
  async function openTimeout() {
    setScenario('billerTimeout', true);
    const user = await open();
    await check(user);
    await screen.findByText('Netflix Standard sedang tidak bisa dihubungi');
    return user;
  }

  it('menyimpan pengingat lalu kembali ke SubSync', async () => {
    // Arrange
    const create = jest.spyOn(repos.subscriptions, 'createManualReminder');
    const user = await openTimeout();

    // Act
    await user.press(button('Simpan Sebagai Pengingat Manual'));

    // Assert
    expect(await screen.findByText(/Pengingat manual dicatat/)).toBeOnTheScreen();
    expect(create).toHaveBeenCalledWith({ billerId: 2, customerRefNumber: EMAIL, dueDay: 28 });
    expect(router.dismissTo).toHaveBeenCalledWith('/subsync');
  });

  it('tidak mengatakan "dicatat" saat server gagal menyimpan', async () => {
    // Arrange
    jest.spyOn(repos.subscriptions, 'createManualReminder').mockRejectedValue(new ApiError(501, 'NOT_IMPLEMENTED', 'x'));
    const user = await openTimeout();

    // Act
    await user.press(button('Simpan Sebagai Pengingat Manual'));

    // Assert
    expect(screen.queryByText(/dicatat/)).not.toBeOnTheScreen();
    expect(router.dismissTo).not.toHaveBeenCalled();
  });
});

describe('ActivateScreen: layanan tidak tersedia', () => {
  it('menampilkan perbaikan tanpa tombol cek tagihan', async () => {
    // Arrange
    mutateState((d) => {
      d.billers[1].status = 'MAINTENANCE';
    });

    // Act
    await open();

    // Assert
    expect(await screen.findByText('Netflix Standard sedang perbaikan')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Cek Tagihan' })).not.toBeOnTheScreen();
  });

  it('menampilkan layanan tidak ditemukan untuk ID biller yang salah', async () => {
    // Arrange
    const unknownBiller = '999';

    // Act
    await open(unknownBiller);

    // Assert
    expect(await screen.findByText('Layanan tidak ditemukan')).toBeOnTheScreen();
  });
});
