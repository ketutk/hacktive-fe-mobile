import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { maskAccount } from '../../src/features/subsync/derive';
import { useMandateDetail } from '../../src/hooks/queries';
import { biometricGate } from '../../src/services/biometric-gate';
import { SCREEN_PADDING, palette, radius, shadow } from '../../src/theme';
import { Banner, Button, Icon, Skeleton, Text } from '../../src/ui';
import { MONTHS_ID_SHORT, formatDate, nextDueDate, pad2, toWib } from '../../src/utils/date';
import { getNow } from '../../src/utils/clock';
import { formatAccountType } from '../../src/utils/format';

/** M-08 Aktivasi Berhasil · Figma 2-1091 (M08-1, M08-2). Data diambil dari detail mandat + params dari M-06. */
export default function SuccessScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const p = useLocalSearchParams<{ mandateId: string; method?: string; verifiedAt?: string; reminder?: string }>();
  const detail = useMandateDetail(Number(p.mandateId));
  const m = detail.data;

  const verifiedAt = p.verifiedAt ? toWib(p.verifiedAt) : toWib(getNow());
  const verifiedLabel = `${verifiedAt.day} ${MONTHS_ID_SHORT[verifiedAt.month - 1]} ${pad2(verifiedAt.hour)}.${pad2(verifiedAt.minute)}`;
  const method = p.method === 'PIN' ? 'PIN wondr' : biometricGate.label();
  const firstDebit = m ? nextDueDate(m.billingCycleDay, getNow()) : null;
  const name = m ? (m.category === 'STREAMING' || m.category === 'SAAS' ? m.billerName.split(' ')[0] : m.billerName) : '';
  // TODO(BE-10): BE belum punya nomor mandat; format dari tanggal & mandateId.
  const number = m ? m.mandateNumber ?? `MDT-${verifiedAt.year}${pad2(verifiedAt.month)}${pad2(verifiedAt.day)}-${String(m.mandateId).padStart(4, '0')}` : '';

  const toCalendar = () => router.dismissTo(firstDebit ? { pathname: '/subsync/calendar', params: { focus: firstDebit } } : '/subsync/calendar');

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
      <View style={styles.blob} pointerEvents="none" />
      <View style={styles.body}>
        <View style={styles.haloOuter} accessibilityElementsHidden>
          <View style={styles.haloInner}>
            <View style={styles.check}>
              <Icon name="check" size={36} color={palette.white} strokeWidth={3} />
            </View>
          </View>
        </View>

        {detail.isError ? (
          <View style={{ alignSelf: 'stretch', marginTop: 24 }}>
            <Banner tone="warning" title="Autodebet aktif" message="Mandat berhasil dibuat, tetapi detailnya belum bisa dimuat." actionLabel="Muat ulang" onAction={() => void detail.refetch()} />
          </View>
        ) : (
          <>
            <Text variant="h2" align="center" style={{ marginTop: 24 }} accessibilityRole="header">
              {m ? `Autodebet ${name} aktif!` : 'Autodebet aktif!'}
            </Text>
            <Text variant="bodySm" color={palette.gray600} align="center" style={{ marginTop: 8, maxWidth: 280 }}>
              Mulai bulan ini, tagihan didebet otomatis. Tidak perlu scan ulang.
            </Text>

            <View style={styles.card}>
              {!m ? (
                <View style={{ gap: 14 }}>
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} height={14} />
                  ))}
                </View>
              ) : (
                <>
                  <Row k="No. mandat" v={number} bold />
                  <Row k="Debet pertama" v={firstDebit ? formatDate(firstDebit) : '-'} bold />
                  <Row k="Pengingat" v={p.reminder ?? 'H-3'} bold />
                  <Row k="Rekening" v={`${formatAccountType(m.account.accountType).replace(/^BNI /, '')} ${maskAccount(m.account.accountNumber)}`} bold />
                  <View style={styles.row}>
                    <Text variant="bodySm" color={palette.gray600}>
                      Verifikasi
                    </Text>
                    <View style={styles.verified}>
                      <Icon name={p.method === 'PIN' ? 'key' : 'faceId'} size={14} color="#137A47" />
                      <Text variant="bodySm" color="#137A47" style={styles.bold}>
                        {method} · {verifiedLabel}
                      </Text>
                    </View>
                  </View>
                </>
              )}
            </View>
          </>
        )}
      </View>

      <View style={{ gap: 12 }}>
        <Button label="Lihat di Kalender" size="L" onPress={toCalendar} />
        <Button label="Kembali ke SubSync" size="L" variant="outline" onPress={() => router.dismissTo('/subsync')} />
        {m?.category === 'UTILITIES' ? <Button label="Tambah tagihan lain" variant="textLink" onPress={() => router.replace({ pathname: '/subsync/catalog', params: { category: 'UTILITIES' } })} /> : null}
      </View>
    </View>
  );
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <View style={styles.row}>
      <Text variant="bodySm" color={palette.gray600}>
        {k}
      </Text>
      <Text variant="bodySm" style={[bold && styles.bold, { flexShrink: 1, textAlign: 'right' }]} numberOfLines={1}>
        {v}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.white, paddingHorizontal: SCREEN_PADDING, overflow: 'hidden' },
  blob: { position: 'absolute', top: -70, right: -90, width: 270, height: 270, borderRadius: 135, backgroundColor: palette.lime100 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  haloOuter: { width: 136, height: 136, borderRadius: 68, backgroundColor: palette.lime200, alignItems: 'center', justifyContent: 'center' },
  haloInner: { width: 108, height: 108, borderRadius: 54, backgroundColor: palette.lime300 + '66', alignItems: 'center', justifyContent: 'center' },
  check: { width: 72, height: 72, borderRadius: 36, backgroundColor: palette.success, alignItems: 'center', justifyContent: 'center' },
  card: { alignSelf: 'stretch', marginTop: 28, padding: 16, gap: 14, borderRadius: radius.alert, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.gray200, ...shadow.xs },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  bold: { fontFamily: 'PlusJakartaSans_700Bold' },
});
