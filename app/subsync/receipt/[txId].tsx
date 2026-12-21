import { useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { maskAccount } from '../../../src/features/subsync/derive';
import { failureLabel, mandateNumberOf, receiptHeadline, receiptNumber, txDateTime } from '../../../src/features/subsync/history';
import { useMandateDetail, useReceipt } from '../../../src/hooks/queries';
import { ShareUnsupportedError, copyReceipt, downloadPdf, saveReceiptImage, shareToWhatsApp, type ReceiptContent } from '../../../src/services/receipt-share';
import { radius, statusTones } from '../../../src/theme';
import { AppBar, Button, Skeleton, useToast } from '../../../src/ui';
import { QueryStateView, queryPhase } from '../../../src/ui/organisms/QueryContent';
import { ReceiptCard } from '../../../src/ui/organisms/subsync/ReceiptCard';
import { ReceiptShareSheet } from '../../../src/ui/organisms/subsync/ReceiptShareSheet';
import { ScreenTemplate } from '../../../src/ui/templates';
import { errorMessage } from '../../../src/utils/errors';
import { formatAccountType } from '../../../src/utils/format';
import { formatRp } from '../../../src/utils/money';

/**
 * M-12 E-Receipt / Bukti Transaksi · Figma 17-16698 (berhasil), 17-17625 (gagal) (M12-2…M12-4).
 * Container: query struk + mandat, penyusunan `ReceiptContent` (satu sumber untuk kartu, PDF, WhatsApp),
 * dan aksi bagikan. Layar `sensitive`: nominal & rekening ditutup saat app di app switcher.
 */
export default function ReceiptScreen() {
  const toast = useToast();
  const { txId } = useLocalSearchParams<{ txId: string }>();
  const id = Number(txId);
  const validId = Number.isFinite(id);
  const q = useReceipt(id);
  const r = q.data;
  const mandate = useMandateDetail(r ? r.mandateId : Number.NaN);
  const [sheet, setSheet] = useState(false);
  const shotRef = useRef<ComponentRef<typeof View>>(null);

  const content = useMemo<ReceiptContent | null>(() => {
    if (!r) return null;
    const head = receiptHeadline(r);
    const ok = r.status === 'SUCCESS';
    const account = `${formatAccountType(r.accountType ?? 'BNI').replace(/^BNI /, '')}${r.accountNumber ? ` ${maskAccount(r.accountNumber)}` : ''}`;
    return {
      title: 'Bukti Transaksi',
      ok,
      headline: head.text,
      amount: ok ? formatRp(r.totalDebited) : undefined,
      subtitle: r.billerName ?? 'Langganan',
      lines: [
        { label: 'No. referensi', value: receiptNumber(r), strong: true },
        { label: 'Tanggal & waktu', value: txDateTime(r.executedAt), strong: true },
        { label: 'ID pelanggan', value: r.customerRefNumber ?? '-', strong: true },
        { label: 'Rekening sumber', value: account, strong: true },
        { label: 'Nominal', value: formatRp(r.amount), strong: true },
        { label: 'Biaya admin', value: formatRp(r.feeAmount), strong: true },
        ...(ok ? [{ label: 'Total debet', value: formatRp(r.totalDebited), strong: true }] : r.failureReason || r.failureCode ? [{ label: 'Alasan gagal', value: failureLabel(r), strong: true }] : []),
      ],
      // T-6: idempotency key adalah data teknis BE, tidak ditampilkan ke nasabah.
      footer: `No. mandat ${mandate.data ? mandateNumberOf(mandate.data) : `#${r.mandateId}`}`,
      fileName: `Struk-${receiptNumber(r)}`,
    };
  }, [r, mandate.data]);

  async function run(fn: () => Promise<void>, doneMsg?: string) {
    try {
      await fn();
      if (doneMsg) toast.show(doneMsg);
    } catch (e) {
      toast.show(e instanceof ShareUnsupportedError ? e.message : errorMessage(e, 'Gagal membagikan struk.'), e instanceof ShareUnsupportedError ? 'info' : 'error');
    }
  }

  // ID dari tautan bukan angka → query nonaktif; tampilkan error, bukan skeleton tanpa akhir.
  const phase = validId ? queryPhase(q) : 'error';

  return (
    <ScreenTemplate sensitive header={<AppBar title="Bukti Transaksi" back />}>
      {phase !== 'ready' || !r || !content ? (
        <QueryStateView
          phase={phase === 'error' ? 'error' : 'loading'}
          error={q.error}
          errorTitle="Struk belum bisa dimuat"
          errorFallback={validId ? undefined : 'Tautan struk tidak valid. Buka dari riwayat transaksi.'}
          onRetry={validId ? () => void q.refetch() : undefined}
          skeleton={<Skeleton height={460} rounded={radius.card} />}
        />
      ) : (
        <>
          <ReceiptCard ref={shotRef} content={content} status={r.status} headlineColor={statusTones[receiptHeadline(r).tone].fg} />
          <View style={styles.actions}>
            <Button label="Bagikan" icon="share" size="L" style={styles.flex} onPress={() => setSheet(true)} />
            <Button label="Unduh PDF" icon="download" variant="outline" size="L" style={styles.flex} onPress={() => void run(() => downloadPdf(content))} />
          </View>
        </>
      )}

      {content ? (
        <ReceiptShareSheet
          visible={sheet}
          onClose={() => setSheet(false)}
          onWhatsApp={() => void run(() => shareToWhatsApp(content))}
          onCopy={() => void run(() => copyReceipt(content), 'Ringkasan struk disalin.')}
          onSaveImage={() => void run(() => saveReceiptImage(shotRef.current))}
        />
      ) : null}
    </ScreenTemplate>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
});
