import { screen, userEvent } from '@testing-library/react-native';
import { ApiError } from '../../../../api/errors';
import { repos } from '../../../../data';
import { makeMandate } from '../../../../test-utils/fixtures';
import { renderWithProviders } from '../../../../test-utils/render';
import { CancelMandateSheet, type CancelTarget } from '../CancelMandateSheet';

const target: CancelTarget = { mandateId: 5, name: 'Netflix Standard', brand: 'Netflix', amount: '186000.00', nextDue: '2026-12-28' };
const button = (name: string) => screen.getByRole('button', { name });

async function open() {
  const onClose = jest.fn();
  const onDone = jest.fn();
  await renderWithProviders(<CancelMandateSheet target={target} onClose={onClose} onDone={onDone} />);
  return { user: userEvent.setup(), onClose, onDone };
}

let updateStatus: jest.SpyInstance;

beforeEach(() => {
  jest.useFakeTimers();
  updateStatus = jest.spyOn(repos.subscriptions, 'updateStatus').mockResolvedValue(makeMandate({ status: 'TERMINATED' }));
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('CancelMandateSheet', () => {
  it('memberi tahu tagihan yang tidak akan dibayar lagi', async () => {
    // Arrange
    const expected = /Tagihan 28 Des 2026 \(Rp186\.000\) dan bulan-bulan berikutnya tidak akan dibayar otomatis/;

    // Act
    await open();

    // Assert
    expect(screen.getByText(expected)).toBeOnTheScreen();
  });

  it('"Pertahankan" menutup sheet tanpa menghentikan autodebet', async () => {
    // Arrange
    const { user, onClose } = await open();

    // Act
    await user.press(button('Pertahankan'));

    // Assert
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(updateStatus).not.toHaveBeenCalled();
  });

  it('menghentikan autodebet atas permintaan nasabah lalu menutup sheet', async () => {
    // Arrange
    const { user, onClose, onDone } = await open();

    // Act
    await user.press(button('Ya, Hentikan Jadwal'));

    // Assert
    expect(updateStatus).toHaveBeenCalledWith(5, 'TERMINATED', 'USER_REQUEST');
    expect(screen.getByText('Autodebet Netflix Standard dihentikan.')).toBeOnTheScreen();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('menampilkan error dan tetap terbuka saat server gagal', async () => {
    // Arrange
    updateStatus.mockRejectedValue(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'x'));
    const { user, onClose, onDone } = await open();

    // Act
    await user.press(button('Ya, Hentikan Jadwal'));

    // Assert
    expect(screen.getByText('Terjadi gangguan di server. Coba lagi nanti.')).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('mengunci semua tombol selama permintaan berjalan', async () => {
    // Arrange
    updateStatus.mockReturnValue(new Promise(() => {}));
    const { user, onClose } = await open();
    await user.press(button('Ya, Hentikan Jadwal'));

    // Act
    await user.press(button('Ya, Hentikan Jadwal'));
    await user.press(button('Pertahankan'));

    // Assert
    expect(updateStatus).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });
});
