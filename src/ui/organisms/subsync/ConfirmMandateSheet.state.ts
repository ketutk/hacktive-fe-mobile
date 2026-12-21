import { produce } from 'immer';

/**
 * Mesin state `ConfirmMandateSheet` (M-07 / M-15 / M15-2), dikelola `useReducer` + Immer `produce`.
 *
 * Fase:
 *   confirm ──scanning──▶ scanning ──submitting──▶ submitting ──success──▶ success (→ `onDone` via timeout)
 *      ▲                     │                         │
 *      │                     ├─ cancelled ─▶ confirm   └─ tanda tangan tidak sah ─▶ failed (+1 percobaan)
 *      │                     ├─ tidak dikenali ─▶ failed (+1 percobaan)
 *      │                     └─ tidak tersedia/terdaftar ─▶ failed (`unavailable`, tanpa penghitung; T-2)
 *      └── back ── pin / pinInfo ◀── openPin (dari confirm atau failed)
 *
 * Semua transisi bersifat murni; nilai yang bergantung pada perangkat (mis. `biometricGate.pinSupported()`)
 * dihitung di komponen lalu dikirim sebagai payload aksi.
 */

export type Phase = 'confirm' | 'scanning' | 'submitting' | 'success' | 'failed' | 'pin' | 'pinInfo';

export const MAX_ATTEMPTS = 3;

export interface SheetState {
  phase: Phase;
  /** Jumlah percobaan biometrik yang gagal sejak sheet dibuka. */
  attempts: number;
  /** Biometrik tidak tersedia/terdaftar di perangkat: bukan percobaan gagal, jadi penghitung & "Coba Lagi" disembunyikan (T-2). */
  unavailable: boolean;
  failMsg: string;
  pinError?: string;
  /** Dinaikkan untuk mengosongkan isian PinPad setelah PIN ditolak. */
  pinKey: number;
}

export type SheetAction =
  /** Sheet dibuka: kembali ke awal (`pinKey` sengaja tidak di-reset, sama seperti sebelumnya). */
  | { type: 'open' }
  /** Kembali ke layar konfirmasi: scan dibatalkan, atau tombol "Kembali" dari PIN/info PIN. */
  | { type: 'back' }
  | { type: 'scanning' }
  | { type: 'submitting' }
  | { type: 'success' }
  /** Percobaan biometrik gagal (tidak dikenali / tanda tangan tidak sah): menambah penghitung. */
  | { type: 'failed'; message: string }
  /** Biometrik tidak tersedia/terdaftar: gagal tanpa menambah penghitung. */
  | { type: 'unavailable'; message: string }
  | { type: 'openPin'; pinSupported: boolean }
  /** PIN ditolak: tampilkan error dan kosongkan PinPad. */
  | { type: 'pinRejected'; message: string }
  /** PIN lolos cek lokal: hapus error sebelum submit. */
  | { type: 'pinAccepted' };

export const initialSheetState: SheetState = {
  phase: 'confirm',
  attempts: 0,
  unavailable: false,
  failMsg: '',
  pinError: undefined,
  pinKey: 0,
};

export const sheetReducer = produce((draft: SheetState, action: SheetAction) => {
  switch (action.type) {
    case 'open':
      draft.phase = 'confirm';
      draft.attempts = 0;
      draft.unavailable = false;
      draft.failMsg = '';
      draft.pinError = undefined;
      return;
    case 'back':
      draft.phase = 'confirm';
      return;
    case 'scanning':
    case 'submitting':
    case 'success':
      draft.phase = action.type;
      return;
    case 'failed':
      draft.attempts += 1;
      draft.failMsg = action.message;
      draft.phase = 'failed';
      return;
    case 'unavailable':
      draft.unavailable = true;
      draft.failMsg = action.message;
      draft.phase = 'failed';
      return;
    case 'openPin':
      draft.phase = action.pinSupported ? 'pin' : 'pinInfo';
      return;
    case 'pinRejected':
      draft.pinError = action.message;
      draft.pinKey += 1;
      return;
    case 'pinAccepted':
      draft.pinError = undefined;
      return;
  }
});
