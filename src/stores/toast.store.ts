/**
 * State toast global (Design System §4.13). Disimpan di Zustand agar bisa dipicu dari luar React
 * (mis. `QueryCache.onError` di `GlobalErrorBridge`) lewat `useToastStore.getState().show(...)`.
 * Tampilan + animasi tetap di `ToastProvider` (`src/ui/organisms/Toast.tsx`), yang hanya membaca store ini.
 *
 * Jangan impor dari barrel `src/ui` atau komponen apa pun di sini: modul ini dipakai
 * `src/api/queryClient.ts` → `GlobalErrorBridge` sehingga impor UI akan membuat siklus.
 */
import { create } from 'zustand';

export type ToastTone = 'success' | 'info' | 'error';

export interface ToastState {
  /** `id` naik tiap `show()` agar pesan yang sama berturut-turut tetap memicu animasi + timer baru. */
  toast: { id: number; message: string; tone: ToastTone } | null;
  show: (message: string, tone?: ToastTone) => void;
  hide: () => void;
}

let seq = 0;

export const useToastStore = create<ToastState>()((set) => ({
  toast: null,
  show: (message, tone = 'success') => {
    seq += 1;
    set({ toast: { id: seq, message, tone } });
  },
  hide: () => set({ toast: null }),
}));
