import type { BillInquiryResult } from '../../../api/billers.api';
import { activationFormReducer, initActivationForm, type ActivationFailureInfo, type ActivationFormState } from '../activation-form';

const inquiry: BillInquiryResult = {
  billerId: 1,
  billerCode: 'NETFLIX_STD',
  customerRefNumber: 'user@example.com',
  billingNature: 'FIXED',
  amount: '186000.00',
  bniFee: '2500.00',
  totalPayable: '188500.00',
  currency: 'IDR',
};

const failure: ActivationFailureInfo = { kind: 'duplicate', origin: 'register', at: '2026-12-02T07:02:00.000Z' };

function makeState(overrides: Partial<ActivationFormState> = {}): ActivationFormState {
  return { ...initActivationForm('user@example.com'), ...overrides };
}

describe('activationFormReducer', () => {
  it('membatalkan hasil cek dan persetujuan saat ID pelanggan diubah', () => {
    // Arrange
    const state = makeState({ result: inquiry, agree: true, accountId: 7 });

    // Act
    const next = activationFormReducer(state, { type: 'editRef', value: 'baru@example.com' });

    // Assert
    expect(next).toEqual(makeState({ ref: 'baru@example.com', result: null, agree: false, accountId: 7 }));
  });

  it('menutup sheet dan menyimpan kegagalan saat sheetFatal membawa failure', () => {
    // Arrange
    const state = makeState({ result: inquiry, sheet: true });

    // Act
    const next = activationFormReducer(state, { type: 'sheetFatal', failure });

    // Assert
    expect(next).toEqual(makeState({ result: inquiry, sheet: false, failure }));
  });

  it('hanya menutup sheet saat sheetFatal tanpa failure', () => {
    // Arrange
    const state = makeState({ result: inquiry, sheet: true });

    // Act
    const next = activationFormReducer(state, { type: 'sheetFatal', failure: null });

    // Assert
    expect(next).toEqual(makeState({ result: inquiry, sheet: false, failure: null }));
  });

  it('menghapus kegagalan dan membuka sheet lagi saat retryRegister', () => {
    // Arrange
    const state = makeState({ result: inquiry, failure });

    // Act
    const next = activationFormReducer(state, { type: 'retryRegister' });

    // Assert
    expect(next).toEqual(makeState({ result: inquiry, failure: null, sheet: true }));
  });

  it('tidak memutasi state sebelumnya', () => {
    // Arrange
    const state = makeState({ result: inquiry, agree: true });

    // Act
    activationFormReducer(state, { type: 'reset' });

    // Assert
    expect(state).toEqual(makeState({ result: inquiry, agree: true }));
  });
});
