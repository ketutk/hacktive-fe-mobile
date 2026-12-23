import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Linking, Share } from 'react-native';
import { downloadPdf, receiptHtml, receiptText, shareToWhatsApp, ShareUnsupportedError, type ReceiptContent } from '../receipt-share';

jest.mock('expo-print', () => ({ printToFileAsync: jest.fn(async () => ({ uri: 'file:///cache/uuid.pdf' })) }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn(async () => {}) }));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn() }));

const content = (o: Partial<ReceiptContent> = {}): ReceiptContent => ({
  title: 'Bukti Transaksi',
  ok: true,
  headline: 'Pembayaran Berhasil',
  amount: 'Rp188.000',
  subtitle: 'Netflix Standard',
  lines: [{ label: 'Total debet', value: 'Rp188.000' }],
  footer: 'No. mandat MDT-1',
  ...o,
});

afterEach(() => jest.restoreAllMocks());

describe('receiptText', () => {
  it('menyusun ringkasan dan meratakan judul dua baris', () => {
    // Arrange
    const failed = content({ headline: 'Pembayaran Gagal,\nSaldo Anda Tidak Cukup', amount: undefined });

    // Act
    const text = receiptText(failed);

    // Assert
    expect(text).toBe('wondr by BNI · Bukti Transaksi\nPembayaran Gagal, Saldo Anda Tidak Cukup\nNetflix Standard\n\nTotal debet: Rp188.000\n\nNo. mandat MDT-1');
  });
});

describe('receiptHtml', () => {
  it('menetralkan HTML dari data biller atau ID pelanggan', () => {
    // Arrange
    const evil = '<script>alert(1)</script>';
    const receipt = content({ subtitle: evil, headline: evil, footer: evil, amount: evil, lines: [{ label: evil, value: `A & B ${evil}` }] });

    // Act
    const html = receiptHtml(receipt);

    // Assert
    expect(html).not.toContain('<script>');
    expect(html).toContain('A &amp; B &lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('tidak menampilkan nominal untuk transaksi gagal', () => {
    // Arrange
    const failed = content({ ok: false, amount: undefined, lines: [] });

    // Act
    const html = receiptHtml(failed);

    // Assert
    expect(html).not.toContain('Rp');
  });
});

describe('shareToWhatsApp', () => {
  it('membuka WhatsApp dengan teks yang sudah dikodekan', async () => {
    // Arrange
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);

    // Act
    await shareToWhatsApp(content());

    // Assert
    expect(openURL).toHaveBeenCalledWith(`whatsapp://send?text=${encodeURIComponent(receiptText(content()))}`);
  });

  it('memakai sheet berbagi sistem saat WhatsApp tidak terpasang', async () => {
    // Arrange
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('not installed'));
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });

    // Act
    await shareToWhatsApp(content());

    // Assert
    expect(share).toHaveBeenCalledWith({ message: receiptText(content()) });
  });
});

describe('downloadPdf', () => {
  it('membagikan PDF yang dibuat dari struk', async () => {
    // Arrange
    const receipt = content();

    // Act
    await downloadPdf(receipt);

    // Assert
    expect(Print.printToFileAsync).toHaveBeenCalledWith({ html: receiptHtml(receipt) });
    expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///cache/uuid.pdf', expect.objectContaining({ mimeType: 'application/pdf' }));
  });

  it('memberi tahu saat HP tidak mendukung berbagi file', async () => {
    // Arrange
    jest.mocked(Sharing.isAvailableAsync).mockResolvedValueOnce(false);

    // Act
    const attempt = downloadPdf(content());

    // Assert
    await expect(attempt).rejects.toBeInstanceOf(ShareUnsupportedError);
  });
});
