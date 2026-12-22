/**
 * Berbagi & unduh E-Receipt (M12-4). Semua fungsi mengembalikan hasil yang bisa ditampilkan sebagai toast,
 * dan melempar `ShareUnsupportedError` bila fitur belum tersedia di platform (mis. simpan gambar di web).
 */
import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Linking, Platform, Share } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { palette, statusTones } from '../theme/tokens';

export class ShareUnsupportedError extends Error {}

export interface ReceiptLine {
  label: string;
  value: string;
  strong?: boolean;
}

export interface ReceiptContent {
  title: string;
  ok: boolean;
  headline: string;
  amount?: string;
  subtitle: string;
  lines: ReceiptLine[];
  footer: string;
  /** Nama file PDF tanpa ekstensi, mis. `Struk-SPOTIFY-20261125-0012`. Tanpa ini, nama acak dari expo-print. */
  fileName?: string;
}

/** Ringkasan teks untuk WhatsApp / salin. */
export function receiptText(c: ReceiptContent): string {
  const head = [`wondr by BNI · ${c.title}`, c.headline.replace(/\n/g, ' '), c.amount ? c.amount : null, c.subtitle].filter(Boolean);
  return [...head, '', ...c.lines.map((l) => `${l.label}: ${l.value}`), '', c.footer].join('\n');
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** HTML sederhana untuk PDF. */
export function receiptHtml(c: ReceiptContent): string {
  const color = c.ok ? statusTones.success.fg : statusTones.danger.fg;
  const rows = c.lines
    .map((l) => `<tr><td style="color:${palette.gray600};padding:6px 0">${esc(l.label)}</td><td style="text-align:right;padding:6px 0;font-weight:${l.strong ? 800 : 600}">${esc(l.value)}</td></tr>`)
    .join('');
  return `<html><head><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
<body style="font-family:Helvetica,Arial,sans-serif;padding:32px;max-width:420px;margin:0 auto">
<div style="font-size:28px;font-weight:800;color:${palette.brandOrange};text-align:center">wondr</div>
<div style="text-align:center;margin-top:16px;font-weight:700;color:${color};white-space:pre-line">${esc(c.headline)}</div>
${c.amount ? `<div style="text-align:center;font-size:32px;font-weight:800;margin-top:8px">${esc(c.amount)}</div>` : ''}
<div style="text-align:center;color:${palette.gray600};margin-top:4px">${esc(c.subtitle)}</div>
<hr style="border:none;border-top:1px dashed ${palette.gray300};margin:20px 0" />
<table style="width:100%;font-size:14px;border-collapse:collapse">${rows}</table>
<p style="color:${palette.gray500};font-size:11px;margin-top:20px">${esc(c.footer)}</p>
</body></html>`;
}

export async function copyReceipt(c: ReceiptContent): Promise<void> {
  await Clipboard.setStringAsync(receiptText(c));
}

/** Buka WhatsApp dengan teks; bila tidak ada aplikasinya, jatuh ke sheet berbagi sistem. */
export async function shareToWhatsApp(c: ReceiptContent): Promise<void> {
  const text = receiptText(c);
  const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
  try {
    if (Platform.OS === 'web') {
      await Linking.openURL(url);
      return;
    }
    // Tanpa canOpenURL: di Android 11+ hasilnya selalu false tanpa deklarasi <queries>. openURL menolak bila WhatsApp tidak ada.
    await Linking.openURL(`whatsapp://send?text=${encodeURIComponent(text)}`);
    return;
  } catch {
    // jatuh ke Share
  }
  await Share.share({ message: text });
}

/** Buat PDF: native → file lalu sheet berbagi; web → dialog cetak browser. */
export async function downloadPdf(c: ReceiptContent): Promise<void> {
  const html = receiptHtml(c);
  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }
  const printed = await Print.printToFileAsync({ html });
  if (!(await Sharing.isAvailableAsync())) throw new ShareUnsupportedError('Berbagi file tidak tersedia di perangkat ini.');
  const uri = c.fileName ? await renamePdf(printed.uri, c.fileName) : printed.uri;
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: c.title });
}

/** Ganti nama acak (UUID) dari expo-print agar file yang disimpan pengguna mudah dikenali. Gagal → pakai nama asli. */
async function renamePdf(uri: string, name: string): Promise<string> {
  try {
    const safe = name.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'Struk';
    const target = new File(Paths.cache, `${safe}.pdf`);
    await new File(uri).move(target, { overwrite: true });
    return target.uri;
  } catch {
    return uri;
  }
}

/** Simpan/berbagi tangkapan layar struk (hanya native). */
export async function saveReceiptImage(viewRef: unknown): Promise<void> {
  if (Platform.OS === 'web') throw new ShareUnsupportedError('Simpan gambar tersedia di aplikasi mobile.');
  const uri = await captureRef(viewRef as never, { format: 'png', quality: 1, result: 'tmpfile' });
  if (!(await Sharing.isAvailableAsync())) throw new ShareUnsupportedError('Berbagi file tidak tersedia di perangkat ini.');
  await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
}
