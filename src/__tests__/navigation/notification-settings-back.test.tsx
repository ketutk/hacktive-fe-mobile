/**
 * Pengaturan Notifikasi yang dibuka dari alur lain harus kembali ke layar asalnya. Memakai expo-router ASLI:
 * router tiruan tidak punya tumpukan layar, jadi tidak bisa menangkap Back yang salah arah.
 */
import { act, cleanup, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter, testRouter } from 'expo-router/testing-library';
import { queryClient } from '../../api/queryClient';
import { startMockApp, stopMockApp } from '../../test-utils/mock-app';

jest.mock('../../theme', () => ({ ...jest.requireActual('../../theme'), useAppFonts: () => true }));
jest.mock('../../features/app/PushBridge', () => ({ PushBridge: () => null }));
jest.mock('../../dev/PushDevActions', () => ({ PushDevActions: () => null }));

const EMAIL = 'baru@gmail.com';

/** Selesaikan query mock dan perpindahan layar yang masih berjalan. */
const settle = () => act(async () => void jest.advanceTimersByTime(1));

async function openVia(...paths: string[]) {
  await renderRouter('./app', { initialUrl: '/home' });
  await settle();
  for (const path of paths) {
    await testRouter.push(path);
    await settle();
  }
}
async function press(name: string | RegExp, role = 'button') {
  await fireEvent.press(screen.getByRole(role as 'button', { name }));
  await settle();
}

beforeEach(() => startMockApp());
afterEach(async () => {
  await cleanup();
  queryClient.clear();
  stopMockApp();
});

describe.each([
  { cara: 'panah kembali', goBack: () => press('Kembali') },
  { cara: 'tombol Back HP', goBack: async () => void (await testRouter.back(), await settle()) },
])('$cara dari Pengaturan Notifikasi', ({ goBack }) => {
  it('kembali ke aktivasi dengan hasil cek tagihan dan pengingat yang baru', async () => {
    // Arrange
    await openVia('/subsync', '/subsync/catalog', '/subsync/activate/2');
    await fireEvent.changeText(await screen.findByLabelText('Email akun Netflix'), EMAIL);
    await press('Cek Tagihan');
    await screen.findByText('Ditemukan');
    await fireEvent.press(screen.getByText('Ubah'));
    await settle();
    await press('H-2', 'tab');
    await press('Simpan');

    // Act
    await goBack();

    // Assert
    expect(screen).toHavePathname('/subsync/activate/2');
    expect(screen.getByDisplayValue(EMAIL)).toBeOnTheScreen();
    expect(screen.getByText('Ditemukan')).toBeOnTheScreen();
    expect(screen.getByText(/Pengingat: H-2/)).toBeOnTheScreen();
  });

  it('kembali ke detail langganan', async () => {
    // Arrange
    await openVia('/subsync', '/subsync/1');
    await press(/^Pengingat/);
    expect(screen).toHavePathname('/subsync/notification-settings');

    // Act
    await goBack();

    // Assert
    expect(screen).toHavePathname('/subsync/1');
  });
});
