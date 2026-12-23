import { act, screen, userEvent } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import { ApiError } from '../../../../api/errors';
import { BiometricError, biometricGate } from '../../../../services/biometric-gate';
import { useAuthStore } from '../../../../stores/auth.store';
import { makeUser } from '../../../../test-utils/fixtures';
import { renderWithProviders } from '../../../../test-utils/render';
import { ConfirmMandateSheet } from '../ConfirmMandateSheet';

const auth = { deviceId: 'd1', challenge: 'c1', signature: 's1' };
const summary = { billerName: 'Netflix Standard', customerRef: 'a@b.co', accountLabel: 'Taplus ••4321', dueAndAmount: '28 · Rp186.000', reminder: 'H-3' };

async function open(overrides: Partial<ComponentProps<typeof ConfirmMandateSheet>> = {}) {
  const props = { visible: true, summary, submit: jest.fn(async () => {}), onDone: jest.fn(), onClose: jest.fn(), onFatal: jest.fn(), ...overrides };
  await renderWithProviders(<ConfirmMandateSheet {...props} />);
  return { ...props, user: userEvent.setup() };
}

const verifyButton = () => screen.getByRole('button', { name: 'Verifikasi dengan Face ID' });
const button = (name: string) => screen.getByRole('button', { name });

async function enterPin(user: ReturnType<typeof userEvent.setup>, pin: string) {
  for (const digit of pin) await user.press(button(`Angka ${digit}`));
}

beforeEach(() => {
  jest.useFakeTimers();
  useAuthStore.setState({ user: makeUser() });
  jest.spyOn(biometricGate, 'isDeviceEnrolled').mockResolvedValue(true);
  jest.spyOn(biometricGate, 'enrollDevice').mockResolvedValue();
  jest.spyOn(biometricGate, 'signMandate').mockResolvedValue(auth);
  jest.spyOn(biometricGate, 'pinMandatePayload').mockResolvedValue({ ...auth, signature: 'pin' });
  jest.spyOn(biometricGate, 'pinSupported').mockReturnValue(true);
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('ConfirmMandateSheet: verifikasi biometrik', () => {
  it('mengirim tanda tangan sekali lalu selesai setelah animasi sukses', async () => {
    // Arrange
    const { user, submit, onDone } = await open();
    await user.press(verifyButton());
    expect(onDone).not.toHaveBeenCalled();

    // Act
    await act(async () => jest.advanceTimersByTime(900));

    // Assert
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledWith(auth, 'BIOMETRIC');
    expect(screen.getByText('Terverifikasi')).toBeOnTheScreen();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('mendaftarkan perangkat lebih dulu saat kuncinya belum ada', async () => {
    // Arrange
    jest.mocked(biometricGate.isDeviceEnrolled).mockResolvedValue(false);
    const { user } = await open();

    // Act
    await user.press(verifyButton());

    // Assert
    expect(biometricGate.enrollDevice).toHaveBeenCalledWith(1);
    expect(biometricGate.signMandate).toHaveBeenCalledTimes(1);
  });

  it('hanya membuat satu mandat saat tombol ditekan dua kali sebelum layar sempat berubah', async () => {
    // Arrange
    let scanned!: (payload: typeof auth) => void;
    jest.mocked(biometricGate.signMandate).mockReturnValue(new Promise((resolve) => (scanned = resolve)));
    const { submit } = await open();
    // Dua klik dalam satu giliran, sebelum React sempat menonaktifkan tombol.
    const click = verifyButton().props.onClick as (e: object) => void;

    // Act
    await act(async () => {
      click({});
      click({});
    });
    await act(async () => scanned(auth));

    // Assert
    expect(biometricGate.signMandate).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('tidak bisa ditutup atau ditekan lagi selama memindai', async () => {
    // Arrange
    jest.mocked(biometricGate.signMandate).mockReturnValue(new Promise(() => {}));
    const { user, onClose } = await open();
    await user.press(verifyButton());

    // Act
    await user.press(screen.getByLabelText('Tutup', { includeHiddenElements: true }));

    // Assert
    expect(onClose).not.toHaveBeenCalled();
    expect(verifyButton()).toBeDisabled();
    expect(screen.getByText('Memindai Face ID…')).toBeOnTheScreen();
  });

  it('kembali ke konfirmasi tanpa mengirim apa pun saat nasabah membatalkan', async () => {
    // Arrange
    jest.mocked(biometricGate.signMandate).mockRejectedValue(new BiometricError('cancelled', 'x'));
    const { user, submit } = await open();

    // Act
    await user.press(verifyButton());

    // Assert
    expect(submit).not.toHaveBeenCalled();
    expect(screen.getByText('Menunggu verifikasi')).toBeOnTheScreen();
    expect(screen.queryByText('Verifikasi gagal')).not.toBeOnTheScreen();
  });

  it('menghitung percobaan gagal dan belum menawarkan PIN sebelum tiga kali', async () => {
    // Arrange
    jest.mocked(biometricGate.signMandate).mockRejectedValue(new BiometricError('failed', 'x'));
    const { user } = await open();
    await user.press(verifyButton());

    // Act
    await user.press(button('Coba Lagi'));

    // Assert
    expect(screen.getByText('Percobaan 2 dari 3')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Gunakan PIN wondr' })).not.toBeOnTheScreen();
  });

  it('menawarkan PIN setelah tiga kali gagal', async () => {
    // Arrange
    jest.mocked(biometricGate.signMandate).mockRejectedValue(new BiometricError('failed', 'x'));
    const { user, submit } = await open();
    await user.press(verifyButton());
    await user.press(button('Coba Lagi'));

    // Act
    await user.press(button('Coba Lagi'));

    // Assert
    expect(screen.getByText(/tidak cocok 3 kali berturut-turut/)).toBeOnTheScreen();
    expect(button('Gunakan PIN wondr')).toBeOnTheScreen();
    expect(submit).not.toHaveBeenCalled();
  });

  it.each(['unavailable', 'not_enrolled'] as const)('tidak menampilkan hitungan dan "Coba Lagi" saat biometrik %s', async (kind) => {
    // Arrange
    jest.mocked(biometricGate.signMandate).mockRejectedValue(new BiometricError(kind, 'x'));
    const { user } = await open();

    // Act
    await user.press(verifyButton());

    // Assert
    expect(screen.getByText(/belum tersedia di perangkat ini/)).toBeOnTheScreen();
    expect(screen.queryByText(/Percobaan/)).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Coba Lagi' })).not.toBeOnTheScreen();
    expect(button('Gunakan PIN wondr')).toBeOnTheScreen();
  });

  it('meneruskan gangguan jaringan ke layar induk, bukan menghitungnya sebagai gagal', async () => {
    // Arrange
    const offline = new ApiError(0, 'NETWORK_ERROR', 'x');
    jest.mocked(biometricGate.signMandate).mockRejectedValue(offline);
    const { user, onFatal } = await open();

    // Act
    await user.press(verifyButton());

    // Assert
    expect(onFatal).toHaveBeenCalledWith(offline);
    expect(screen.queryByText('Verifikasi gagal')).not.toBeOnTheScreen();
  });
});

describe('ConfirmMandateSheet: jawaban server', () => {
  it('menganggap tanda tangan yang ditolak server sebagai percobaan gagal', async () => {
    // Arrange
    const submit = jest.fn().mockRejectedValue(new ApiError(401, 'INVALID_BIOMETRIC_SIGNATURE', 'x'));
    const { user, onFatal, onDone } = await open({ submit });

    // Act
    await user.press(verifyButton());

    // Assert
    expect(screen.getByText(/Mandat belum dibuat dan tidak ada dana yang terpotong/)).toBeOnTheScreen();
    expect(screen.getByText('Percobaan 1 dari 3')).toBeOnTheScreen();
    expect(onFatal).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('meneruskan error lain ke layar induk tanpa menampilkan sukses', async () => {
    // Arrange
    const duplicate = new ApiError(409, 'MANDATE_ALREADY_EXISTS', 'x');
    const { user, onFatal, onDone } = await open({ submit: jest.fn().mockRejectedValue(duplicate) });

    // Act
    await user.press(verifyButton());
    await act(async () => jest.advanceTimersByTime(900));

    // Assert
    expect(onFatal).toHaveBeenCalledWith(duplicate);
    expect(onDone).not.toHaveBeenCalled();
    expect(screen.queryByText('Terverifikasi')).not.toBeOnTheScreen();
  });
});

describe('ConfirmMandateSheet: PIN', () => {
  it('menolak PIN 000000, mengosongkan isian, dan tidak mengirim mandat', async () => {
    // Arrange
    const { user, submit } = await open();
    await user.press(button('Pakai PIN wondr'));

    // Act
    await enterPin(user, '000000');

    // Assert
    expect(screen.getByText('PIN salah. Coba lagi.')).toBeOnTheScreen();
    expect(screen.getByLabelText('0 dari 6 digit PIN terisi')).toBeOnTheScreen();
    expect(submit).not.toHaveBeenCalled();
  });

  it('mengirim mandat dengan metode PIN', async () => {
    // Arrange
    const { user, submit } = await open();
    await user.press(button('Pakai PIN wondr'));

    // Act
    await enterPin(user, '123456');

    // Assert
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledWith({ ...auth, signature: 'pin' }, 'PIN');
  });

  it('mewajibkan biometrik saat server tidak mendukung PIN', async () => {
    // Arrange
    jest.mocked(biometricGate.pinSupported).mockReturnValue(false);
    const { user } = await open();

    // Act
    await user.press(button('Pakai PIN wondr'));

    // Assert
    expect(screen.getByText('Wajib verifikasi biometrik')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Angka 1' })).not.toBeOnTheScreen();
  });

  it('kembali dari PIN ke layar konfirmasi', async () => {
    // Arrange
    const { user } = await open();
    await user.press(button('Pakai PIN wondr'));

    // Act
    await user.press(button('Kembali ke Face ID'));

    // Assert
    expect(verifyButton()).toBeOnTheScreen();
  });
});
