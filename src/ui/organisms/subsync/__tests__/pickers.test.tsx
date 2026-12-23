import { render, screen, userEvent } from '@testing-library/react-native';
import { monthGrid } from '../../../../features/subsync/derive';
import { makeAccount } from '../../../../test-utils/fixtures';
import { AccountPicker } from '../AccountPicker';
import { CalendarGrid, type CalendarDot } from '../CalendarGrid';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('AccountPicker', () => {
  const accounts = [makeAccount(), makeAccount({ accountId: 11, accountNumber: '1111112222', balance: '5000.00' })];
  const show = async (o: Partial<Parameters<typeof AccountPicker>[0]> = {}) => {
    const props = { accounts, loading: false, errorText: null, onRetry: jest.fn(), selectedId: 10, onSelect: jest.fn(), ...o };
    await render(<AccountPicker {...props} />);
    return props;
  };

  it('memilih rekening yang diketuk', async () => {
    // Arrange
    const { onSelect } = await show();

    // Act
    await userEvent.setup().press(screen.getAllByRole('radio')[1]);

    // Assert
    expect(onSelect).toHaveBeenCalledWith(11);
  });

  it('menyamarkan nomor rekening', async () => {
    // Arrange
    const full = /0987654321/;

    // Act
    await show();

    // Assert
    expect(screen.queryByText(full)).not.toBeOnTheScreen();
    expect(screen.getByText(/4321$/)).toBeOnTheScreen();
  });

  it('menawarkan coba lagi saat rekening gagal dimuat', async () => {
    // Arrange
    const { onRetry } = await show({ errorText: 'Gagal' });

    // Act
    await userEvent.setup().press(screen.getByRole('button', { name: 'Coba lagi' }));

    // Assert
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
  });
});

describe('CalendarGrid', () => {
  const dot: CalendarDot = { category: 'STREAMING' };
  const show = async (o: Partial<Parameters<typeof CalendarGrid>[0]> = {}) => {
    const onSelect = jest.fn();
    await render(<CalendarGrid cells={monthGrid('2026-12')} year={2026} month={12} today="2026-12-02" selected={null} dotsByDay={{ 28: [dot, dot, dot, dot] }} onSelect={onSelect} {...o} />);
    return onSelect;
  };

  it('mengirim tanggal yang diketuk', async () => {
    // Arrange
    const onSelect = await show();

    // Act
    await userEvent.setup().press(screen.getByRole('button', { name: '28, 4 tagihan' }));

    // Assert
    expect(onSelect).toHaveBeenCalledWith(28);
  });

  it('meringkas lebih dari tiga tagihan dalam sehari', async () => {
    // Arrange
    const overflow = '+1';

    // Act
    await show();

    // Assert
    expect(screen.getByText(overflow)).toBeOnTheScreen();
  });

  it('hanya menandai hari ini di bulan yang sedang berjalan', async () => {
    // Arrange
    const nextMonth = { cells: monthGrid('2027-01'), year: 2027, month: 1 };

    // Act
    await show(nextMonth);

    // Assert
    expect(screen.queryByRole('button', { name: /hari ini/ })).not.toBeOnTheScreen();
  });
});
