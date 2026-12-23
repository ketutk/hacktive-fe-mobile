import { render, screen, userEvent } from '@testing-library/react-native';
import { Checkbox } from '../../atoms/Checkbox';
import { Toggle } from '../../atoms/Toggle';
import { FilterChips } from '../FilterChips';
import { MonthSwitcher } from '../MonthSwitcher';
import { TextInput } from '../TextInput';
import { ReminderPicker } from '../subsync/ReminderPicker';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('TextInput password', () => {
  const field = () => screen.getByLabelText('Password');

  it('menyembunyikan password sejak awal', async () => {
    // Arrange
    const ui = <TextInput label="Password" secure value="rahasia" />;

    // Act
    await render(ui);

    // Assert
    expect(field().props.secureTextEntry).toBe(true);
  });

  it('menampilkan lalu menyembunyikan password lagi', async () => {
    // Arrange
    await render(<TextInput label="Password" secure value="rahasia" />);
    const user = userEvent.setup();
    await user.press(screen.getByRole('button', { name: 'Tampilkan password' }));
    expect(field().props.secureTextEntry).toBe(false);

    // Act
    await user.press(screen.getByRole('button', { name: 'Sembunyikan password' }));

    // Assert
    expect(field().props.secureTextEntry).toBe(true);
  });

  it('mengutamakan pesan error di atas bantuan', async () => {
    // Arrange
    const ui = <TextInput label="Email" helper="Format sesuai" error="Email salah" valid />;

    // Act
    await render(ui);

    // Assert
    expect(screen.getByText('Email salah')).toBeOnTheScreen();
    expect(screen.queryByText('Format sesuai')).not.toBeOnTheScreen();
  });
});

describe('Toggle', () => {
  it.each([true, false])('meminta nilai kebalikan dari %s', async (value) => {
    // Arrange
    const onValueChange = jest.fn();
    await render(<Toggle value={value} onValueChange={onValueChange} label="Tarif" />);

    // Act
    await userEvent.setup().press(screen.getByRole('switch', { name: 'Tarif' }));

    // Assert
    expect(onValueChange).toHaveBeenCalledWith(!value);
  });

  it('tidak bereaksi saat nonaktif', async () => {
    // Arrange
    const onValueChange = jest.fn();
    await render(<Toggle value onValueChange={onValueChange} label="Tarif" disabled />);

    // Act
    await userEvent.setup().press(screen.getByRole('switch', { name: 'Tarif' }));

    // Assert
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('Checkbox', () => {
  it('membuka centang saat sudah tercentang', async () => {
    // Arrange
    const onChange = jest.fn();
    await render(<Checkbox checked onChange={onChange} label="Setuju" />);

    // Act
    await userEvent.setup().press(screen.getByRole('checkbox', { name: 'Setuju' }));

    // Assert
    expect(onChange).toHaveBeenCalledWith(false);
  });
});

describe('FilterChips', () => {
  it('menandai pilihan aktif dan mengirim nilai, bukan label', async () => {
    // Arrange
    const onChange = jest.fn();
    await render(<FilterChips options={[{ value: 'ALL', label: 'Semua' }, { value: 'FAILED', label: 'Gagal' }]} value="ALL" onChange={onChange} />);

    // Act
    await userEvent.setup().press(screen.getByRole('tab', { name: 'Gagal' }));

    // Assert
    expect(screen.getByRole('tab', { name: 'Semua' })).toBeSelected();
    expect(onChange).toHaveBeenCalledWith('FAILED');
  });
});

describe('MonthSwitcher', () => {
  it.each([
    { tombol: 'Bulan sebelumnya', prev: 1, next: 0 },
    { tombol: 'Bulan berikutnya', prev: 0, next: 1 },
  ])('$tombol memanggil arah yang benar', async ({ tombol, prev, next }) => {
    // Arrange
    const [onPrev, onNext] = [jest.fn(), jest.fn()];
    await render(<MonthSwitcher label="Desember 2026" onPrev={onPrev} onNext={onNext} />);

    // Act
    await userEvent.setup().press(screen.getByRole('button', { name: tombol }));

    // Assert
    expect(onPrev).toHaveBeenCalledTimes(prev);
    expect(onNext).toHaveBeenCalledTimes(next);
  });
});

describe('ReminderPicker', () => {
  it('menjelaskan bahwa debet tetap berjalan saat pengingat dimatikan', async () => {
    // Arrange
    const ui = <ReminderPicker value="off" onChange={jest.fn()} />;

    // Act
    await render(ui);

    // Assert
    expect(screen.getByText('Tidak ada pengingat. Tagihan tetap didebet otomatis di hari H.')).toBeOnTheScreen();
  });

  it('mengirim pilihan hari', async () => {
    // Arrange
    const onChange = jest.fn();
    await render(<ReminderPicker value="3" onChange={onChange} />);

    // Act
    await userEvent.setup().press(screen.getByRole('tab', { name: 'H-7' }));

    // Assert
    expect(onChange).toHaveBeenCalledWith('7');
  });
});
