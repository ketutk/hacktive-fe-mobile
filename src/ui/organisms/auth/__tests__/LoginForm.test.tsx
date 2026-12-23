import { render, screen, userEvent } from '@testing-library/react-native';
import { LoginForm, type LoginFormProps } from '../LoginForm';

function makeProps(overrides: Partial<LoginFormProps> = {}): LoginFormProps {
  return { onSubmit: jest.fn(), busy: false, onForgotPassword: jest.fn(), onBack: jest.fn(), ...overrides };
}

describe('LoginForm', () => {
  it('menonaktifkan tombol Masuk saat form masih kosong', async () => {
    // Arrange
    const props = makeProps();

    // Act
    await render(<LoginForm {...props} />);

    // Assert
    expect(screen.getByRole('button', { name: 'Masuk' })).toBeDisabled();
  });

  it('menampilkan pesan format dan menahan tombol Masuk saat email tidak valid', async () => {
    // Arrange
    const user = userEvent.setup();
    await render(<LoginForm {...makeProps()} />);
    await user.type(screen.getByLabelText('Password'), 'rahasia123');

    // Act: user.type mengakhiri isian dengan blur
    await user.type(screen.getByLabelText('Email'), 'bukan-email');

    // Assert
    expect(screen.getByText('Format email belum benar')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Masuk' })).toBeDisabled();
  });

  it('mengirim email dan password saat tombol Masuk ditekan', async () => {
    // Arrange
    const user = userEvent.setup();
    const props = makeProps();
    await render(<LoginForm {...props} />);
    await user.type(screen.getByLabelText('Email'), 'user@example.com');
    await user.type(screen.getByLabelText('Password'), 'rahasia123');

    // Act
    await user.press(screen.getByRole('button', { name: 'Masuk' }));

    // Assert
    expect(props.onSubmit).toHaveBeenCalledTimes(1);
    expect(props.onSubmit).toHaveBeenCalledWith('user@example.com', 'rahasia123');
  });

  it('menampilkan error kredensial dari layar', async () => {
    // Arrange
    const props = makeProps({ passwordError: 'Email atau password salah.' });

    // Act
    await render(<LoginForm {...props} />);

    // Assert
    expect(screen.getByText('Email atau password salah.')).toBeOnTheScreen();
  });
});
