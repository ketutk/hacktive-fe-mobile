/** "BNI TAPLUS MUDA" → "BNI Taplus Muda" (singkatan 2–4 huruf kapital dipertahankan). */
export function formatAccountType(raw: string): string {
  return raw
    .split(/\s+/)
    .map((w) => (/^(BNI|BRI|PLN|PDAM|ID)$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join(' ');
}

/** "Dimas Aditya" → "DA" */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? '';
}
