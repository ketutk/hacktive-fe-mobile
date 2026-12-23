import { render, screen, userEvent } from '@testing-library/react-native';
import { ApiError } from '../../../../api/errors';
import { useToastStore } from '../../../../stores/toast.store';
import { PauseMandateDialog, type PauseTarget } from '../PauseMandateDialog';

const mockMutateAsync = jest.fn();

// Factory: `hooks/queries` asli memuat lapisan data (API, penyimpanan token) yang tidak diuji di sini.
jest.mock('../../../../hooks/queries', () => ({
  useUpdateMandateStatus: () => ({ mutateAsync: mockMutateAsync, isPending: false }),
}));

const target: PauseTarget = { mandateId: 5, name: 'Netflix', amount: '186000.00', nextDue: '2026-12-25' };

describe('PauseMandateDialog', () => {
  beforeEach(() => {
    mockMutateAsync.mockReset();
    useToastStore.getState().hide();
  });

  it('menampilkan nama langganan dan tanggal debet yang dihentikan', async () => {
    // Arrange
    const onClose = jest.fn();

    // Act
    await render(<PauseMandateDialog target={target} onClose={onClose} />);

    // Assert
    expect(screen.getByText('Jeda Netflix?')).toBeOnTheScreen();
    expect(screen.getByText('Tidak ada debet mulai 25 Des sampai kamu melanjutkannya.')).toBeOnTheScreen();
  });

  it('menjeda mandat, menampilkan toast hemat, lalu menutup dialog', async () => {
    // Arrange
    const user = userEvent.setup();
    const onClose = jest.fn();
    mockMutateAsync.mockResolvedValue(undefined);
    await render(<PauseMandateDialog target={target} onClose={onClose} />);

    // Act
    await user.press(screen.getByRole('button', { name: 'Ya, Jeda' }));

    // Assert
    expect(mockMutateAsync).toHaveBeenCalledWith({ mandateId: 5, status: 'PAUSED' });
    expect(useToastStore.getState().toast).toMatchObject({ message: 'Netflix dijeda. Kamu hemat Rp186.000/bulan.', tone: 'success' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('menampilkan toast error dan tetap terbuka saat gagal menjeda', async () => {
    // Arrange
    const user = userEvent.setup();
    const onClose = jest.fn();
    mockMutateAsync.mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', 'offline'));
    await render(<PauseMandateDialog target={target} onClose={onClose} />);

    // Act
    await user.press(screen.getByRole('button', { name: 'Ya, Jeda' }));

    // Assert
    expect(useToastStore.getState().toast).toMatchObject({ message: 'Tidak bisa terhubung ke server. Periksa koneksimu.', tone: 'error' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('hanya menutup dialog saat Batal ditekan', async () => {
    // Arrange
    const user = userEvent.setup();
    const onClose = jest.fn();
    await render(<PauseMandateDialog target={target} onClose={onClose} />);

    // Act
    await user.press(screen.getByRole('button', { name: 'Batal' }));

    // Assert
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });
});
