/**
 * State form aktivasi (M-06/M-07/M-17/M-18) sebagai reducer Immer murni, dipisah dari layar
 * `app/subsync/activate/[billerId].tsx` agar layar hanya merangkai query/mutasi dan tampilan.
 */
import { produce } from 'immer';
import type { BillInquiryResult } from '../../api/billers.api';

/** Jenis layar gagal aktivasi: M-17 (biller timeout) atau M-18 (sudah terdaftar). */
export type ActivationErrorKind = 'timeout' | 'duplicate';

export type ActivationFailureInfo = { kind: ActivationErrorKind; origin: 'inquiry' | 'register'; at: string };

/**
 * State form aktivasi dalam satu reducer Immer. Fase tampilan diturunkan, bukan disimpan:
 *   `failure` ada → 'error' · `result` ada → 'result' · selain itu → 'input'.
 * Alur: editRef → inquiryStart → inquirySuccess (result) | inquiryError (banner/inline) | failure (timeout M-17)
 *   → selectAccount/setAgree → openSheet → closeSheet | sheetFatal (gagal daftar: M-17/M-18 atau toast)
 *   → retryRegister (buka sheet lagi). `reset` mengosongkan hasil cek, error, dan persetujuan; `ref`,
 *   rekening terpilih, dan status sheet dibiarkan.
 * Nilai tidak murni (mis. jam `at` pada `ActivationFailureInfo`) dihitung di komponen lalu dikirim sebagai payload.
 */
export interface ActivationFormState {
  ref: string;
  result: BillInquiryResult | null;
  inquiryError: unknown;
  failure: ActivationFailureInfo | null;
  accountId: number | null;
  agree: boolean;
  sheet: boolean;
}

export type ActivationFormAction =
  /** Ketik ID pelanggan; mengubah ID setelah ada hasil/error membatalkan hasil sebelumnya. */
  | { type: 'editRef'; value: string }
  | { type: 'reset' }
  /** Mulai cek tagihan: hapus hasil & error lama (persetujuan tidak disentuh). */
  | { type: 'inquiryStart' }
  | { type: 'inquirySuccess'; result: BillInquiryResult }
  | { type: 'inquiryError'; error: unknown }
  | { type: 'failure'; failure: ActivationFailureInfo }
  | { type: 'selectAccount'; accountId: number }
  | { type: 'setAgree'; value: boolean }
  | { type: 'openSheet' }
  | { type: 'closeSheet' }
  /** Error fatal dari sheet: tutup sheet, lalu tampilkan M-17/M-18 bila ada `failure` (selain itu toast di komponen). */
  | { type: 'sheetFatal'; failure: ActivationFailureInfo | null }
  /** "Coba Lagi" untuk kegagalan pendaftaran: hapus failure dan buka sheet lagi. */
  | { type: 'retryRegister' };

export const initActivationForm = (refParam: string | undefined): ActivationFormState => ({
  ref: typeof refParam === 'string' ? refParam : '',
  result: null,
  inquiryError: null,
  failure: null,
  accountId: null,
  agree: false,
  sheet: false,
});

export const activationFormReducer = produce((draft: ActivationFormState, action: ActivationFormAction) => {
  switch (action.type) {
    case 'editRef':
      draft.ref = action.value;
      if (draft.result || draft.failure || draft.inquiryError) clearInquiry(draft);
      return;
    case 'reset':
      clearInquiry(draft);
      return;
    case 'inquiryStart':
      draft.result = null;
      draft.inquiryError = null;
      draft.failure = null;
      return;
    case 'inquirySuccess':
      draft.result = action.result;
      return;
    case 'inquiryError':
      draft.inquiryError = action.error;
      return;
    case 'failure':
      draft.failure = action.failure;
      return;
    case 'selectAccount':
      draft.accountId = action.accountId;
      return;
    case 'setAgree':
      draft.agree = action.value;
      return;
    case 'openSheet':
      draft.sheet = true;
      return;
    case 'closeSheet':
      draft.sheet = false;
      return;
    case 'sheetFatal':
      draft.sheet = false;
      if (action.failure) draft.failure = action.failure;
      return;
    case 'retryRegister':
      draft.failure = null;
      draft.sheet = true;
      return;
  }
});

function clearInquiry(draft: ActivationFormState) {
  draft.result = null;
  draft.inquiryError = null;
  draft.failure = null;
  draft.agree = false;
}
