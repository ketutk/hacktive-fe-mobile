import { initialSheetState, sheetReducer, type SheetAction, type SheetState } from '../ConfirmMandateSheet.state';

const run = (actions: SheetAction[], from: SheetState = initialSheetState) => actions.reduce((s, a) => sheetReducer(s, a), from);

describe('sheetReducer', () => {
  it.each(['scanning', 'submitting', 'success'] as const)('berpindah ke fase %s tanpa menambah percobaan', (type) => {
    // Arrange
    const state = initialSheetState;

    // Act
    const next = sheetReducer(state, { type });

    // Assert
    expect(next).toEqual({ ...initialSheetState, phase: type });
  });

  it('menambah hitungan setiap kali biometrik tidak dikenali', () => {
    // Arrange
    const state = run([{ type: 'failed', message: 'satu' }]);

    // Act
    const next = sheetReducer(state, { type: 'failed', message: 'dua' });

    // Assert
    expect(next).toMatchObject({ phase: 'failed', attempts: 2, failMsg: 'dua' });
  });

  it('tidak menghitung biometrik yang tidak tersedia sebagai percobaan gagal', () => {
    // Arrange
    const state = initialSheetState;

    // Act
    const next = sheetReducer(state, { type: 'unavailable', message: 'belum tersedia' });

    // Assert
    expect(next).toMatchObject({ phase: 'failed', attempts: 0, unavailable: true, failMsg: 'belum tersedia' });
  });

  it('mempertahankan hitungan percobaan saat pemindaian berikutnya dibatalkan', () => {
    // Arrange
    const state = run([{ type: 'failed', message: 'x' }, { type: 'scanning' }]);

    // Act
    const next = sheetReducer(state, { type: 'back' });

    // Assert
    expect(next).toMatchObject({ phase: 'confirm', attempts: 1 });
  });

  it.each([
    { pinSupported: true, phase: 'pin' },
    { pinSupported: false, phase: 'pinInfo' },
  ])('membuka $phase saat pinSupported=$pinSupported', ({ pinSupported, phase }) => {
    // Arrange
    const state = initialSheetState;

    // Act
    const next = sheetReducer(state, { type: 'openPin', pinSupported });

    // Assert
    expect(next.phase).toBe(phase);
  });

  it('mengosongkan isian PIN setelah ditolak', () => {
    // Arrange
    const state = run([{ type: 'openPin', pinSupported: true }]);

    // Act
    const next = sheetReducer(state, { type: 'pinRejected', message: 'PIN salah' });

    // Assert
    expect(next).toMatchObject({ phase: 'pin', pinError: 'PIN salah', pinKey: state.pinKey + 1 });
  });

  it('menghapus pesan error saat PIN diterima', () => {
    // Arrange
    const state = run([{ type: 'pinRejected', message: 'PIN salah' }]);

    // Act
    const next = sheetReducer(state, { type: 'pinAccepted' });

    // Assert
    expect(next.pinError).toBeUndefined();
  });

  it('memulai dari awal saat sheet dibuka lagi', () => {
    // Arrange
    const state = run([{ type: 'failed', message: 'x' }, { type: 'unavailable', message: 'y' }, { type: 'pinRejected', message: 'z' }]);

    // Act
    const next = sheetReducer(state, { type: 'open' });

    // Assert
    expect(next).toEqual({ ...initialSheetState, pinKey: 1 });
  });
});
