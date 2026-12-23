import { act, screen } from '@testing-library/react-native';
import { useToastStore } from '../../../stores/toast.store';
import { renderWithProviders } from '../../../test-utils/render';

const show = (message: string) => act(async () => useToastStore.getState().show(message));
const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

beforeEach(async () => {
  jest.useFakeTimers();
  useToastStore.setState({ toast: null });
  await renderWithProviders(<></>);
});
afterEach(() => jest.useRealTimers());

describe('Toast', () => {
  it('hilang sendiri setelah sekitar 3 detik', async () => {
    // Arrange
    await show('Tersimpan');
    await wait(2900);
    expect(screen.getByText('Tersimpan')).toBeOnTheScreen();

    // Act
    await wait(600);

    // Assert
    expect(screen.queryByText('Tersimpan')).not.toBeOnTheScreen();
  });

  it('toast baru tampil penuh, tidak ikut terhapus oleh waktu toast lama', async () => {
    // Arrange
    await show('Pertama');
    await wait(2900);
    await show('Kedua');

    // Act
    await wait(600);

    // Assert
    expect(screen.getByText('Kedua')).toBeOnTheScreen();
    expect(screen.queryByText('Pertama')).not.toBeOnTheScreen();
  });
});
