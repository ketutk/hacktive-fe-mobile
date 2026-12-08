/**
 * Pilihan pengingat PRD (BR-02): H-7, H-5, H-3 (default), H-2, H-1, Nonaktif.
 * BE menyimpan sebagai `daysBefore` (0–14) + `isEnabled`. "Nonaktif" = isEnabled=false
 * (daysBefore tetap disimpan agar bisa dikembalikan). Keputusan Q6: hanya global, tidak per produk.
 */
export type ReminderChoice = '7' | '5' | '3' | '2' | '1' | 'off';

export const REMINDER_OPTIONS: { value: ReminderChoice; label: string }[] = [
  { value: '7', label: 'H-7' },
  { value: '5', label: 'H-5' },
  { value: '3', label: 'H-3' },
  { value: '2', label: 'H-2' },
  { value: '1', label: 'H-1' },
  { value: 'off', label: 'Nonaktif' },
];

export const DEFAULT_REMINDER: ReminderChoice = '3';

export function toReminderChoice(daysBefore: number, isEnabled: boolean): ReminderChoice {
  if (!isEnabled) return 'off';
  const v = String(daysBefore) as ReminderChoice;
  return REMINDER_OPTIONS.some((o) => o.value === v && v !== 'off') ? v : DEFAULT_REMINDER;
}

export function fromReminderChoice(choice: ReminderChoice, lastDaysBefore = Number(DEFAULT_REMINDER)): { daysBefore: number; isEnabled: boolean } {
  return choice === 'off' ? { daysBefore: lastDaysBefore, isEnabled: false } : { daysBefore: Number(choice), isEnabled: true };
}

/** Teks bantuan di bawah pemilih, contoh: "Kami kabari 3 hari sebelum saldo terpotong." */
export function reminderHelp(choice: ReminderChoice): string {
  return choice === 'off'
    ? 'Tidak ada pengingat. Tagihan tetap didebet otomatis di hari H.'
    : `Kami kabari ${choice} hari sebelum saldo terpotong.`;
}

export function reminderLabel(choice: ReminderChoice): string {
  return choice === 'off' ? 'Nonaktif' : `H-${choice}`;
}
