import { act, fireEvent, screen } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { useAuthStore } from '../../../stores/auth.store';
import { PUSH_PREVIEW_TTL_MS, usePushPreviewStore } from '../../../stores/push-preview.store';
import { makeUser } from '../../../test-utils/fixtures';
import { startMockApp, stopMockApp } from '../../../test-utils/mock-app';
import { renderWithProviders } from '../../../test-utils/render';
import { PushProvider } from '../PushPreview';

const KEY = 'subsync_pref_push_preview';
const LAMA = { title: 'Pengingat H-3: Netflix', body: 'Netflix akan didebet tanggal 15.' };
const BARU = { title: 'Debet berhasil: Spotify', body: 'Rp54.990 berhasil didebet.' };

const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

/** Isi penyimpanan seperti yang ditinggalkan app yang tertutup `ageMs` setelah kartu tampil. */
const saveCard = (ageMs: number) =>
  SecureStore.setItemAsync(KEY, JSON.stringify({ state: { message: LAMA, shownAt: Date.now() - ageMs }, version: 1 }));

const savedState = async () => JSON.parse((await SecureStore.getItemAsync(KEY)) ?? 'null')?.state;

const openApp = async () => {
  await renderWithProviders(
    <PushProvider>
      <></>
    </PushProvider>
  );
  await wait(0);
};

beforeEach(async () => {
  startMockApp();
  usePushPreviewStore.setState({ message: null, shownAt: null });
  await SecureStore.deleteItemAsync(KEY);
});
afterEach(stopMockApp);

describe('PushPreview', () => {
  it('kartu yang masih tampil saat app tertutup muncul lagi, lalu hilang dan terhapus setelah 6 detik', async () => {
    // Arrange
    await saveCard(1000);
    await openApp();
    expect(screen.getByText(LAMA.title)).toBeOnTheScreen();

    // Act
    await wait(6500);

    // Assert
    expect(screen.queryByText(LAMA.title)).not.toBeOnTheScreen();
    expect(await savedState()).toEqual({ message: null, shownAt: null });
  });

  it('kartu yang diketuk terhapus dari penyimpanan', async () => {
    // Arrange
    await saveCard(1000);
    await openApp();

    // Act
    await act(async () => void fireEvent.press(screen.getByRole('button')));
    await wait(500);

    // Assert
    expect(await savedState()).toEqual({ message: null, shownAt: null });
  });

  it('kartu tersimpan yang sudah lama tidak ditampilkan', async () => {
    // Arrange
    await saveCard(PUSH_PREVIEW_TTL_MS + 1000);

    // Act
    await openApp();

    // Assert
    expect(screen.queryByText(LAMA.title)).not.toBeOnTheScreen();
  });

  it('kartu baru tidak tertimpa kartu tersimpan yang masih dibaca', async () => {
    // Arrange
    await saveCard(1000);

    // Act
    await act(async () => {
      const reading = usePushPreviewStore.persist.rehydrate();
      usePushPreviewStore.getState().show(BARU);
      await reading;
    });

    // Assert
    expect(usePushPreviewStore.getState().message).toEqual(BARU);
  });

  it('kartu disembunyikan selama app terkunci dan tampil setelah kunci dibuka', async () => {
    // Arrange
    useAuthStore.setState({ user: null, isLocked: true });
    await saveCard(1000);
    await openApp();
    expect(screen.queryByText(LAMA.title)).not.toBeOnTheScreen();

    // Act
    await act(async () => useAuthStore.setState({ user: makeUser(), isLocked: false }));
    await wait(0);

    // Assert
    expect(screen.getByText(LAMA.title)).toBeOnTheScreen();
  });

  it('kartu dihapus saat nasabah keluar', async () => {
    // Arrange
    await saveCard(1000);
    await openApp();

    // Act
    await act(async () => useAuthStore.setState({ user: null, isLocked: false }));
    await wait(0);

    // Assert
    expect(screen.queryByText(LAMA.title)).not.toBeOnTheScreen();
    expect(await savedState()).toEqual({ message: null, shownAt: null });
  });

  it('hanya menyimpan isi kartu dan waktunya', async () => {
    // Act
    await act(async () => usePushPreviewStore.getState().show(LAMA));

    // Assert
    expect(await savedState()).toEqual({ message: LAMA, shownAt: Date.now() });
  });

  it('penyimpanan rusak diabaikan', async () => {
    // Arrange
    await SecureStore.setItemAsync(KEY, '{rusak');

    // Act
    await openApp();

    // Assert
    expect(usePushPreviewStore.getState().message).toBeNull();
  });
});
