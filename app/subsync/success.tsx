import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { maskAccount } from '../../src/features/subsync/derive';
import { mandateNumberOf } from '../../src/features/subsync/history';
import { useMandateDetail } from '../../src/hooks/queries';
import { biometricGate } from '../../src/services/biometric-gate';
import { SCREEN_PADDING, palette, radius, shadow, space } from '../../src/theme';
import { Banner, Button, Icon, Skeleton, Text } from '../../src/ui';
import { KeyValueRow } from '../../src/ui/molecules/KeyValueRow';
import { StickyActionBar } from '../../src/ui/molecules/StickyActionBar';
import { SuccessHero } from '../../src/ui/molecules/SuccessHero';
import { ScreenTemplate } from '../../src/ui/templates';
import { MONTHS_ID_SHORT, formatDate, nextDueDate, pad2, toWib } from '../../src/utils/date';
import { getNow } from '../../src/utils/clock';
import { formatAccountType } from '../../src/utils/format';

const VERIFIED_GREEN = '#137A47';

/**
 * M-08 Aktivasi Berhasil · Figma 2-1091 (M08-1, M08-2). Data diambil dari detail mandat + params dari M-06.
 * Template statis (tanpa scroll) dengan backdrop blob dan footer CTA.
 */
export default function SuccessScreen() {
  const router = useRouter();
  const p = useLocalSearchParams<{ mandateId: string; method?: string; verifiedAt?: string; reminder?: string }>();
  const detail = useMandateDetail(Number(p.mandateId));
  const m = detail.data;

  const verifiedAt = p.verifiedAt ? toWib(p.verifiedAt) : toWib(getNow());
  const verifiedLabel = `${verifiedAt.day} ${MONTHS_ID_SHORT[verifiedAt.month - 1]} ${pad2(verifiedAt.hour)}.${pad2(verifiedAt.minute)}`;
  const method = p.method === 'PIN' ? 'PIN wondr' : biometricGate.label();
  const firstDebit = m ? nextDueDate(m.billingCycleDay, getNow()) : null;
  const name = m ? (m.category === 'STREAMING' || m.category === 'SAAS' ? m.billerName.split(' ')[0] : m.billerName) : '';

  const toCalendar = () => router.dismissTo(firstDebit ? { pathname: '/subsync/calendar', params: { focus: firstDebit } } : '/subsync/calendar');

  return (
    <ScreenTemplate
      mode="static"
      background={palette.white}
      backdrop={<View style={styles.blob} />}
      footer={
        <StickyActionBar background="transparent" gap={space[3]}>
          <Button label="Lihat di Kalender" size="L" onPress={toCalendar} />
          <Button label="Kembali ke SubSync" size="L" variant="outline" onPress={() => router.dismissTo('/subsync')} />
          {m?.category === 'UTILITIES' ? <Button label="Tambah tagihan lain" variant="textLink" onPress={() => router.replace({ pathname: '/subsync/catalog', params: { category: 'UTILITIES' } })} /> : null}
        </StickyActionBar>
      }
    >
      <View style={styles.body}>
        {detail.isError && !m ? (
          <>
            <SuccessHero />
            <View style={styles.full}>
              <Banner tone="warning" title="Autodebet aktif" message="Mandat berhasil dibuat, tetapi detailnya belum bisa dimuat." actionLabel="Muat ulang" onAction={() => void detail.refetch()} />
            </View>
          </>
        ) : (
          <>
            <SuccessHero title={m ? `Autodebet ${name} aktif!` : 'Autodebet aktif!'} message="Mulai bulan ini, tagihan didebet otomatis. Tidak perlu scan ulang." />
            <View style={styles.card}>
              {!m ? (
                <View style={styles.skeleton} accessibilityLabel="Memuat" accessibilityRole="progressbar">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} height={14} />
                  ))}
                </View>
              ) : (
                <>
                  <KeyValueRow label="No. mandat" value={mandateNumberOf(m)} />
                  <KeyValueRow label="Debet pertama" value={firstDebit ? formatDate(firstDebit) : '-'} />
                  <KeyValueRow label="Pengingat" value={p.reminder ?? 'H-3'} />
                  <KeyValueRow label="Rekening" value={`${formatAccountType(m.account.accountType).replace(/^BNI /, '')} ${maskAccount(m.account.accountNumber)}`} />
                  <KeyValueRow
                    label="Verifikasi"
                    value={
                      <View style={styles.verified}>
                        <Icon name={p.method === 'PIN' ? 'key' : 'faceId'} size={14} color={VERIFIED_GREEN} />
                        <Text variant="bodySm" color={VERIFIED_GREEN} style={styles.bold}>
                          {method} · {verifiedLabel}
                        </Text>
                      </View>
                    }
                  />
                </>
              )}
            </View>
          </>
        )}
      </View>
    </ScreenTemplate>
  );
}

const styles = StyleSheet.create({
  blob: { position: 'absolute', top: -70, right: -90, width: 270, height: 270, borderRadius: 135, backgroundColor: palette.lime100 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: SCREEN_PADDING },
  full: { alignSelf: 'stretch', marginTop: space[6] },
  card: { alignSelf: 'stretch', marginTop: 28, padding: space[4], gap: 14, borderRadius: radius.alert, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.gray200, ...shadow.xs },
  skeleton: { gap: 14 },
  verified: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  bold: { fontFamily: 'PlusJakartaSans_700Bold' },
});
