import { useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { maskAccount } from '../../../src/features/subsync/derive';
import { failureLabel, receiptHeadline, receiptNumber, shortKey, txDateTime } from '../../../src/features/subsync/history';
import { useMandateDetail, useReceipt } from '../../../src/hooks/queries';
import { ShareUnsupportedError, copyReceipt, downloadPdf, saveReceiptImage, shareToWhatsApp, type ReceiptContent } from '../../../src/services/receipt-share';
import { SCREEN_PADDING, palette, radius, shadow, statusTones } from '../../../src/theme';
import { AppBar, Banner, BottomSheet, Button, Icon, ListItem, Skeleton, Text, WondrLogo, useToast } from '../../../src/ui';
import { errorMessage, errorRequestId } from '../../../src/utils/errors';
import { formatAccountType } from '../../../src/utils/format';
import { formatRp } from '../../../src/utils/money';

/** M-12 E-Receipt / Bukti Transaksi · Figma 17-16698 (berhasil), 17-17625 (gagal) (M12-2…M12-4). */
export default function ReceiptScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { txId } = useLocalSearchParams<{ txId: string }>();
  const q = useReceipt(Number(txId));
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
        ...(ok ? [{ label: 'Total debet', value: formatRp(r.totalDebited), strong: true }] : r.failureReason ? [{ label: 'Alasan gagal', value: failureLabel(r.failureReason), strong: true }] : []),
      ],
      footer: `Idempotency ref: ${shortKey(r.idempotencyKey)} · Mandat ${mandate.data?.mandateNumber ?? `#${r.mandateId}`}`,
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

  const tone = r ? statusTones[receiptHeadline(r).tone] : statusTones.neutral;
  const ok = r?.status === 'SUCCESS';

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppBar title="Bukti Transaksi" back />
      <ScrollView contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING, paddingBottom: insets.bottom + 24, gap: 16 }}>
        {q.isError ? (
          <Banner tone="danger" title="Struk belum bisa dimuat" message={`${errorMessage(q.error)}${errorRequestId(q.error) ? ` (ID: ${errorRequestId(q.error)})` : ''}`} actionLabel="Coba lagi" onAction={() => void q.refetch()} />
        ) : q.isLoading || !r || !content ? (
          <Skeleton height={460} rounded={radius.card} />
        ) : (
          <>
            <View ref={shotRef} collapsable={false} style={styles.card}>
              <View style={{ alignItems: 'center' }}>
                <WondrLogo />
              </View>
              <View style={[styles.badge, { backgroundColor: ok ? palette.successBg : r.status === 'FAILED' ? palette.danger : palette.warningBg }]}>
                <Icon name={ok ? 'check' : r.status === 'FAILED' ? 'close' : 'clock'} size={28} color={ok ? palette.success : r.status === 'FAILED' ? palette.white : palette.warning} strokeWidth={2.5} />
              </View>
              <Text variant="label" color={tone.fg} align="center" style={{ fontSize: 14, lineHeight: 20 }}>
                {content.headline}
              </Text>
              {ok ? (
                <Text variant="display" align="center" style={{ fontVariant: ['tabular-nums'] }}>
                  {content.amount}
                </Text>
              ) : null}
              <Text variant="bodySm" color={palette.gray600} align="center">
                {content.subtitle}
              </Text>
              <View style={styles.dashed} />
              <View style={{ gap: 12 }}>
                {content.lines.map((l) => {
                  const total = l.label === 'Total debet';
                  return (
                    <View key={l.label}>
                      {total ? <View style={styles.sep} /> : null}
                      <View style={styles.row}>
                        <Text variant={total ? 'title' : 'bodySm'} color={total ? palette.gray900 : palette.gray600} style={{ flexShrink: 0 }}>
                          {l.label}
                        </Text>
                        <Text variant={total ? 'title' : 'bodySm'} style={[{ flexShrink: 1, flexGrow: 1, textAlign: 'right', fontVariant: ['tabular-nums'] }, !total && { fontFamily: 'PlusJakartaSans_700Bold' }]}>
                          {l.value}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
              <Text variant="caption" color={palette.gray500} style={{ marginTop: 4 }}>
                {content.footer}
              </Text>
            </View>

            <View style={styles.actions}>
              <Button label="Bagikan" icon="share" size="L" style={{ flex: 1 }} onPress={() => setSheet(true)} />
              <Button label="Unduh PDF" icon="download" variant="outline" size="L" style={{ flex: 1 }} onPress={() => void run(() => downloadPdf(content))} />
            </View>
          </>
        )}
      </ScrollView>

      <BottomSheet visible={sheet} onClose={() => setSheet(false)} title="Bagikan struk">
        {content ? (
          <View>
            <ListItem title="WhatsApp" subtitle="Kirim ringkasan struk" left={<Icon name="chat" />} chevron onPress={() => { setSheet(false); void run(() => shareToWhatsApp(content)); }} />
            <ListItem title="Salin ringkasan" subtitle="Tempel di aplikasi lain" left={<Icon name="copy" />} chevron onPress={() => { setSheet(false); void run(() => copyReceipt(content), 'Ringkasan struk disalin.'); }} />
            <ListItem title="Simpan gambar" subtitle="Bagikan tangkapan struk" left={<Icon name="image" />} chevron divider={false} onPress={() => { setSheet(false); void run(() => saveReceiptImage(shotRef.current)); }} />
          </View>
        ) : null}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.gray25 },
  card: { backgroundColor: palette.white, borderRadius: radius.card, padding: 20, gap: 12, ...shadow.card },
  badge: { width: 56, height: 56, borderRadius: 28, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  dashed: { height: 1, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: palette.gray300, marginVertical: 4 },
  sep: { height: 1, backgroundColor: palette.gray200, marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  actions: { flexDirection: 'row', gap: 12 },
});
