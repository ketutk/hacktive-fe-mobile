/**
 * State simulasi push (M-13): kartu lock-screen yang sedang tampil. Disimpan di Zustand agar bisa
 * dipicu dari mana saja (termasuk luar React) lewat `usePushPreviewStore.getState().show(...)`.
 * Tampilan, animasi, timer 6 dtk, dan navigasi tetap di `PushProvider` (`src/ui/organisms/PushPreview.tsx`).
 *
 * Jangan impor dari barrel `src/ui` atau komponen apa pun di sini (hindari siklus impor).
 */
import type { Href } from 'expo-router';
import { create } from 'zustand';

export interface PushMessage {
  title: string;
  body: string;
  /** Tujuan deep link saat kartu diketuk (M-09 / M-12). */
  href?: Href;
}

export interface PushPreviewState {
  message: PushMessage | null;
  show: (m: PushMessage) => void;
  hide: () => void;
}

export const usePushPreviewStore = create<PushPreviewState>()((set) => ({
  message: null,
  // Salinan dangkal: referensi selalu baru, jadi `show()` dengan objek yang sama tetap memulai ulang animasi + timer.
  show: (m) => set({ message: { ...m } }),
  hide: () => set({ message: null }),
}));
