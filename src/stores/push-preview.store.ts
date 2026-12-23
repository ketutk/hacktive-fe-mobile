/**
 * State simulasi push (M-13): kartu lock-screen yang sedang tampil. Disimpan di Zustand agar bisa
 * dipicu dari mana saja (termasuk luar React) lewat `usePushPreviewStore.getState().show(...)`.
 * Tampilan, animasi, timer 6 dtk, dan navigasi tetap di `PushProvider` (`src/ui/organisms/PushPreview.tsx`).
 *
 * Disimpan dengan `persist` supaya kartu yang masih tampil saat app tertutup muncul lagi setelah dibuka.
 * Isinya memuat nama biller dan nominal, jadi disimpan di SecureStore (`tokenStorage`), baru dibaca oleh
 * `PushProvider` setelah nasabah masuk, dan dihapus saat kartu ditutup atau sesi berakhir.
 *
 * Jangan impor dari barrel `src/ui` atau komponen apa pun di sini (hindari siklus impor).
 */
import type { Href } from 'expo-router';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { tokenStorage } from '../services/token-storage';

export interface PushMessage {
  title: string;
  body: string;
  /** Tujuan deep link saat kartu diketuk (M-09 / M-12). */
  href?: Href;
}

export interface PushPreviewState {
  message: PushMessage | null;
  /** Waktu kartu ditampilkan (epoch ms), untuk membuang kartu tersimpan yang sudah lama. */
  shownAt: number | null;
  show: (m: PushMessage) => void;
  hide: () => void;
}

/** Kartu tersimpan yang lebih tua dari ini tidak ditampilkan lagi. */
export const PUSH_PREVIEW_TTL_MS = 5 * 60_000;

/** Gagal membaca/menulis penyimpanan tidak boleh mengganggu kartu yang sedang tampil. */
const secureStorage: StateStorage = {
  getItem: (name) => tokenStorage.getPref(name).catch(() => null),
  setItem: (name, value) => tokenStorage.setPref(name, value).catch(() => {}),
  removeItem: (name) => tokenStorage.setPref(name, null).catch(() => {}),
};

type PersistedPushPreview = Pick<PushPreviewState, 'message' | 'shownAt'>;

export const usePushPreviewStore = create<PushPreviewState>()(
  persist(
    (set) => ({
      message: null,
      shownAt: null,
      // Salinan dangkal: referensi selalu baru, jadi `show()` dengan objek yang sama tetap memulai ulang animasi + timer.
      show: (m) => set({ message: { ...m }, shownAt: Date.now() }),
      hide: () => set({ message: null, shownAt: null }),
    }),
    {
      name: 'push_preview',
      version: 1,
      storage: createJSONStorage(() => secureStorage),
      partialize: (s): PersistedPushPreview => ({ message: s.message, shownAt: s.shownAt }),
      // Dibaca manual oleh `PushProvider` setelah nasabah masuk, bukan saat modul dimuat.
      skipHydration: true,
      migrate: () => ({ message: null, shownAt: null }),
      // Bawaan Zustand menimpa kartu baru dengan kartu tersimpan bila `show()` dipanggil saat hidrasi berjalan.
      merge: (persisted, current) => {
        if (current.message) return current;
        const saved = persisted as PersistedPushPreview | undefined;
        if (!saved?.message || saved.shownAt === null) return current;
        const age = Date.now() - saved.shownAt;
        if (age < 0 || age > PUSH_PREVIEW_TTL_MS) return current;
        return { ...current, message: saved.message, shownAt: saved.shownAt };
      },
    }
  )
);
