import { render, screen, userEvent } from '@testing-library/react-native';
import { PinPad } from '../PinPad';

const key = (name: string) => screen.getByRole('button', { name });
const filled = (n: number) => screen.getByLabelText(`${n} dari 6 digit PIN terisi`);

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

async function open() {
  const onComplete = jest.fn();
  const view = await render(<PinPad onComplete={onComplete} resetKey={0} />);
  const user = userEvent.setup();
  const enter = async (pin: string) => {
    for (const d of pin) await user.press(key(`Angka ${d}`));
  };
  return { onComplete, user, enter, view };
}

describe('PinPad', () => {
  it('mengirim PIN hanya setelah digit keenam', async () => {
    // Arrange
    const { onComplete, enter } = await open();
    await enter('12345');
    expect(onComplete).not.toHaveBeenCalled();

    // Act
    await enter('6');

    // Assert
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith('123456');
  });

  it('mengabaikan digit setelah PIN penuh', async () => {
    // Arrange
    const { onComplete, enter } = await open();
    await enter('123456');

    // Act
    await enter('7');

    // Assert
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(filled(6)).toBeOnTheScreen();
  });

  it('menghapus digit terakhir dan aman saat kosong', async () => {
    // Arrange
    const { user, enter } = await open();
    await enter('1');

    // Act
    await user.press(key('Hapus digit'));
    await user.press(key('Hapus digit'));

    // Assert
    expect(filled(0)).toBeOnTheScreen();
  });

  it('mengosongkan isian saat resetKey berubah', async () => {
    // Arrange
    const { enter, view, onComplete } = await open();
    await enter('123');

    // Act
    await view.rerender(<PinPad onComplete={onComplete} resetKey={1} />);

    // Assert
    expect(filled(0)).toBeOnTheScreen();
  });

  it('tidak pernah menampilkan digit PIN di indikator', async () => {
    // Arrange
    const { enter } = await open();

    // Act
    await enter('11');

    // Assert: hanya tombol angka 1 yang memuat teks "1"
    expect(screen.getAllByText('1')).toHaveLength(1);
  });
});
