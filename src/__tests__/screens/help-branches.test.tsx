import { screen, userEvent } from '@testing-library/react-native';
import { Linking } from 'react-native';
import BranchesScreen from '../../../app/branches';
import HelpScreen from '../../../app/help';
import type { LocateResult } from '../../features/content/locate';
import { useAuthStore } from '../../stores/auth.store';
import { startMockApp, stopMockApp } from '../../test-utils/mock-app';
import { renderWithProviders } from '../../test-utils/render';
import { router } from '../../test-utils/router';

jest.mock('expo-router', () => jest.requireActual('../../test-utils/router').expoRouterMock);
jest.mock('../../ui/organisms/help/BranchMap', () => ({ BranchMap: () => null }));

const mockLocate = jest.fn<Promise<LocateResult>, [{ fresh?: boolean }]>();
jest.mock('../../services/location.service', () => ({ locate: (o: { fresh?: boolean }) => mockLocate(o) }));

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const MONAS = { latitude: -6.1754, longitude: 106.8272 };

let openURL: jest.SpyInstance;
let openSettings: jest.SpyInstance;

beforeEach(() => {
  startMockApp();
  // Rute publik: harus bekerja tanpa nasabah yang masuk.
  useAuthStore.setState({ user: null });
  mockLocate.mockReset();
  // Linking bawaan mock RN sudah berupa jest.fn(), jadi riwayat panggilannya harus dikosongkan sendiri.
  openURL = jest.spyOn(Linking, 'openURL').mockReset().mockResolvedValue(undefined);
  openSettings = jest.spyOn(Linking, 'openSettings').mockReset().mockResolvedValue();
});
afterEach(stopMockApp);

describe('HelpScreen', () => {
  async function open() {
    await renderWithProviders(<HelpScreen />);
    return userEvent.setup();
  }
  /** Kontak bawaan BNI Call; dialog konfirmasi belum terbuka. */
  const contact = () => screen.getByText('BNI Call');

  it('menampilkan FAQ, kontak, dan peringatan keamanan tanpa login', async () => {
    // Arrange
    const warning = /BNI tidak pernah meminta PIN, password, atau kode OTP/;

    // Act
    await open();

    // Assert
    expect(screen.getByText('Apa itu Wondr SubSync?')).toBeOnTheScreen();
    expect(screen.getByText('1500046')).toBeOnTheScreen();
    expect(screen.getByText(warning)).toBeOnTheScreen();
  });

  it('meminta konfirmasi sebelum menelepon', async () => {
    // Arrange
    const user = await open();

    // Act
    await user.press(contact());

    // Assert
    expect(screen.getByText('Telepon BNI Call?')).toBeOnTheScreen();
    expect(openURL).not.toHaveBeenCalled();
  });

  it('menelepon setelah dikonfirmasi', async () => {
    // Arrange
    const user = await open();
    await user.press(contact());

    // Act
    await user.press(button('Telepon'));

    // Assert
    expect(openURL).toHaveBeenCalledWith('tel:1500046');
  });

  it('menampilkan nomornya saat HP tidak bisa menelepon', async () => {
    // Arrange
    openURL.mockRejectedValue(new Error('no handler'));
    const user = await open();
    await user.press(contact());

    // Act
    await user.press(button('Telepon'));

    // Assert
    expect(screen.getByText('Tidak bisa membuka telepon. Hubungi 1500046')).toBeOnTheScreen();
  });

  it('membuka daftar cabang', async () => {
    // Arrange
    const user = await open();

    // Act
    await user.press(button('Cari cabang & ATM'));

    // Assert
    expect(router.push).toHaveBeenCalledWith('/branches');
  });
});

describe('BranchesScreen', () => {
  async function open() {
    await renderWithProviders(<BranchesScreen />);
    return userEvent.setup();
  }
  const names = () => screen.getAllByText(/^Contoh (Cabang|ATM) \d$/).map((n) => n.props.children);

  it('memberi label bahwa lokasi demo bukan lokasi BNI sebenarnya', async () => {
    // Arrange
    const label = 'Data contoh untuk demo, bukan lokasi BNI yang sebenarnya.';

    // Act
    await open();

    // Assert
    expect(screen.getByText(label)).toBeOnTheScreen();
  });

  it('tidak meminta lokasi sebelum tombolnya diketuk', async () => {
    // Arrange
    const expected = 4;

    // Act
    await open();

    // Assert
    expect(names()).toHaveLength(expected);
    expect(mockLocate).not.toHaveBeenCalled();
  });

  it('menyaring ATM', async () => {
    // Arrange
    const user = await open();

    // Act
    await user.press(screen.getByRole('tab', { name: 'ATM' }));

    // Assert
    expect(names()).toEqual(['Contoh ATM 1', 'Contoh ATM 2']);
  });

  it('mengurutkan dari yang terdekat setelah lokasi ditemukan', async () => {
    // Arrange
    mockLocate.mockResolvedValue({ status: 'ok', position: MONAS, approximate: false });
    const user = await open();

    // Act
    await user.press(button('Gunakan lokasi saya'));

    // Assert
    expect(names()).toEqual(['Contoh Cabang 1', 'Contoh ATM 1', 'Contoh ATM 2', 'Contoh Cabang 2']);
  });

  it('"Perbarui lokasi" mencari posisi baru', async () => {
    // Arrange
    mockLocate.mockResolvedValue({ status: 'ok', position: MONAS, approximate: false });
    const user = await open();
    await user.press(button('Gunakan lokasi saya'));

    // Act
    await user.press(button('Perbarui lokasi'));

    // Assert
    expect(mockLocate.mock.calls).toEqual([[{ fresh: false }], [{ fresh: true }]]);
  });

  it('mengarahkan ke Pengaturan saat izin lokasi diblokir', async () => {
    // Arrange
    mockLocate.mockResolvedValue({ status: 'denied', canAskAgain: false });
    const user = await open();
    await user.press(button('Gunakan lokasi saya'));

    // Act
    await user.press(button('Buka Pengaturan'));

    // Assert
    expect(openSettings).toHaveBeenCalledTimes(1);
    expect(button('Gunakan lokasi saya')).toBeOnTheScreen();
  });

  it.each([
    { hasil: { status: 'denied', canAskAgain: true }, pesan: /Izin lokasi belum diberikan/ },
    { hasil: { status: 'off' }, pesan: /Layanan lokasi HP sedang mati/ },
    { hasil: { status: 'failed' }, pesan: /Posisimu belum ditemukan/ },
  ] as const)('tetap menampilkan semua lokasi saat hasilnya $hasil.status', async ({ hasil, pesan }) => {
    // Arrange
    mockLocate.mockResolvedValue(hasil);
    const user = await open();

    // Act
    await user.press(button('Gunakan lokasi saya'));

    // Assert
    expect(screen.getByText(pesan)).toBeOnTheScreen();
    expect(names()).toHaveLength(4);
  });
});
