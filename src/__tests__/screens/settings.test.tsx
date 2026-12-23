import { act, screen, userEvent, waitFor } from '@testing-library/react-native';
import SettingsScreen from '../../../app/subsync/(tabs)/settings';
import { ApiError } from '../../api/errors';
import { repos } from '../../data';
import { qk } from '../../hooks/queries';
import { startMockApp, stopMockApp } from '../../test-utils/mock-app';
import { renderWithProviders } from '../../test-utils/render';

jest.mock('expo-router', () => jest.requireActual('../../test-utils/router').expoRouterMock);

const saveButton = () => screen.getByRole('button', { name: 'Simpan' });
const reminder = (name: string) => screen.getByRole('tab', { name });
const hike = () => screen.getByRole('switch', { name: 'Peringatan kenaikan tarif' });

/** Preferensi awal di server: H-3, peringatan tarif aktif. */
async function open() {
  const { client } = await renderWithProviders(<SettingsScreen />);
  await screen.findByRole('tab', { name: 'H-3' });
  return { user: userEvent.setup(), client };
}

beforeEach(() => startMockApp());
afterEach(stopMockApp);

describe('SettingsScreen', () => {
  it('"Simpan" mati selama belum ada perubahan', async () => {
    // Arrange
    const expected = 'H-3';

    // Act
    await open();

    // Assert
    expect(reminder(expected)).toBeSelected();
    expect(saveButton()).toBeDisabled();
  });

  it('"Simpan" mati lagi saat perubahan dikembalikan', async () => {
    // Arrange
    const { user } = await open();
    await user.press(reminder('H-7'));

    // Act
    await user.press(reminder('H-3'));

    // Assert
    expect(saveButton()).toBeDisabled();
  });

  it('menyimpan pengingat dan peringatan tarif yang dipilih', async () => {
    // Arrange
    const update = jest.spyOn(repos.notifications, 'updatePreferences');
    const { user } = await open();
    await user.press(reminder('H-7'));
    await user.press(hike());

    // Act
    await user.press(saveButton());

    // Assert
    expect(await screen.findByText('Preferensi disimpan')).toBeOnTheScreen();
    expect(update).toHaveBeenCalledWith({ daysBefore: 7, isEnabled: true, alertOnPriceHike: false });
    expect(saveButton()).toBeDisabled();
  });

  it('mempertahankan pilihan nasabah saat gagal disimpan', async () => {
    // Arrange
    jest.spyOn(repos.notifications, 'updatePreferences').mockRejectedValue(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'x'));
    const { user } = await open();
    await user.press(reminder('H-7'));

    // Act
    await user.press(saveButton());

    // Assert
    expect(await screen.findByText('Terjadi gangguan di server. Coba lagi nanti.')).toBeOnTheScreen();
    expect(reminder('H-7')).toBeSelected();
    expect(saveButton()).toBeEnabled();
  });

  it('data baru dari server tidak menimpa pilihan yang belum disimpan', async () => {
    // Arrange
    const { user, client } = await open();
    await user.press(reminder('H-7'));
    const current = client.getQueryData<object>(qk.preferences);

    // Act
    await act(async () => client.setQueryData(qk.preferences, { ...current, daysBefore: 1, alertOnPriceHike: false }));

    // Assert: peringatan tarif belum diubah nasabah, jadi mengikuti server; pengingat tetap pilihannya
    await waitFor(() => expect(hike()).not.toBeChecked());
    expect(reminder('H-7')).toBeSelected();
  });

  it('memuat preferensi setelah "Coba lagi"', async () => {
    // Arrange
    jest.spyOn(repos.notifications, 'getPreferences').mockRejectedValueOnce(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'x'));
    await renderWithProviders(<SettingsScreen />);
    await screen.findByText('Pengaturan belum bisa dimuat');

    // Act
    await userEvent.setup().press(screen.getByRole('button', { name: 'Coba lagi' }));

    // Assert
    expect(await screen.findByRole('tab', { name: 'H-3' })).toBeSelected();
  });
});
