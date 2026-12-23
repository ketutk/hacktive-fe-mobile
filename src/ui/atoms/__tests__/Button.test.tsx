import { render, screen, userEvent } from '@testing-library/react-native';
import { Button } from '../Button';

describe('Button', () => {
  it('memanggil onPress sekali saat ditekan', async () => {
    // Arrange
    const user = userEvent.setup();
    const onPress = jest.fn();
    await render(<Button label="Simpan" onPress={onPress} />);

    // Act
    await user.press(screen.getByRole('button', { name: 'Simpan' }));

    // Assert
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('tidak memanggil onPress saat disabled', async () => {
    // Arrange
    const user = userEvent.setup();
    const onPress = jest.fn();
    await render(<Button label="Simpan" onPress={onPress} disabled />);

    // Act
    await user.press(screen.getByRole('button', { name: 'Simpan' }));

    // Assert
    expect(onPress).not.toHaveBeenCalled();
  });

  it('tidak memanggil onPress saat loading', async () => {
    // Arrange
    const user = userEvent.setup();
    const onPress = jest.fn();
    await render(<Button label="Simpan" onPress={onPress} loading />);

    // Act
    await user.press(screen.getByRole('button', { name: 'Simpan' }));

    // Assert
    expect(onPress).not.toHaveBeenCalled();
  });

  it('menandai tombol sibuk dan menyembunyikan teks label saat loading', async () => {
    // Arrange
    const label = 'Simpan';

    // Act
    await render(<Button label={label} loading />);

    // Assert
    expect(screen.getByRole('button', { name: label })).toBeBusy();
    expect(screen.queryByText(label)).not.toBeOnTheScreen();
  });
});
