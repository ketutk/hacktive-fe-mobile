import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BiometricAuthPayload } from '../../../src/api/biometrics.api';
import type { BillInquiryResult } from '../../../src/api/billers.api';
import { validateCustomerRef } from '../../../src/api/billers.api';
import { ActivationErrorCard, type ActivationErrorKind } from '../../../src/ui/molecules/subsync/ActivationErrorCard';
import { ConfirmMandateSheet, type VerifyMethod } from '../../../src/ui/organisms/subsync/ConfirmMandateSheet';
import { billerSubtitle, billingDayFor, maintenanceMessage, refInputFor } from '../../../src/features/subsync/activation';
import { maskAccount } from '../../../src/features/subsync/derive';
import { useAccounts, useBiller, useCreateManualReminder, useInquiry, useMandates, usePreferences, useRegisterMandate } from '../../../src/hooks/queries';
import { SCREEN_PADDING, palette, radius, shadow } from '../../../src/theme';
import { AppBar, Banner, BillerLogo, Button, Card, Checkbox, Icon, RadioCard, Skeleton, StatusChip, Text, TextInput, useToast } from '../../../src/ui';
import { getNow } from '../../../src/utils/clock';
import { formatTime } from '../../../src/utils/date';
import { errorCode, errorDetail, errorMessage, errorRequestId, isFieldError } from '../../../src/utils/errors';
import { formatAccountType } from '../../../src/utils/format';
import { formatRp } from '../../../src/utils/money';
import { DEFAULT_REMINDER, reminderLabel, toReminderChoice } from '../../../src/utils/reminder';

type Failure = { kind: ActivationErrorKind; origin: 'inquiry' | 'register'; at: string };

/** M-06 Form Aktivasi Autodebet · Figma 23-19577 (langkah 1) & 2-733 (langkah 2), M-07 sheet, M-17/M-18 error. */
export default function ActivateScreen() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  // `ref`: diisi dari "Daftar Ulang" di detail mandat yang sudah dihentikan.
  const { billerId: raw, ref: refParam } = useLocalSearchParams<{ billerId: string; ref?: string }>();
  const billerId = Number(raw);

  const biller = useBiller(billerId);
  const accounts = useAccounts();
  const mandates = useMandates();
  const prefs = usePreferences();
  const inquiry = useInquiry();
  const register = useRegisterMandate();
  const manualReminder = useCreateManualReminder();

  const [ref, setRef] = useState(typeof refParam === 'string' ? refParam : '');
  const [result, setResult] = useState<BillInquiryResult | null>(null);
  const [inquiryError, setInquiryError] = useState<unknown>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [accountId, setAccountId] = useState<number | null>(null);
  const [agree, setAgree] = useState(false);
  const [sheet, setSheet] = useState(false);
  // Ref (bukan state): `onDone` dipanggil dari closure sheet yang dibuat sebelum mandat tercipta.
  const created = useRef<{ mandateId: number; method: VerifyMethod } | null>(null);

  const b = biller.data;
  const input = useMemo(() => (b ? refInputFor(b) : null), [b]);
  const trimmed = ref.trim();
  const valid = !!b && trimmed.length > 0 && validateCustomerRef(trimmed, b.regexValidator);
  const touched = trimmed.length > 0;
  /** I-13: ID ditolak validasi BE → tampil inline di input, bukan banner. */
  const refRejected = errorCode(inquiryError) === 'INVALID_CUSTOMER_REF' || isFieldError(inquiryError, 'customerRefNumber');

  const accountList = accounts.data ?? [];
  const selectedId = accountId ?? accountList[0]?.accountId ?? null;
  const account = accountList.find((a) => a.accountId === selectedId);
  const reminder = prefs.data ? toReminderChoice(prefs.data.daysBefore, prefs.data.isEnabled) : DEFAULT_REMINDER;
  const billingDay = b ? billingDayFor(b, getNow(), result?.billingCycleDay) : 0;
  const unitAmount = result ? result.amount : '0.00';

  const reset = () => {
    setResult(null);
    setInquiryError(null);
    setFailure(null);
    setAgree(false);
  };

  const check = useCallback(() => {
    if (!b || !valid) return;
    setResult(null);
    setInquiryError(null);
    setFailure(null);
    inquiry.mutate(
      { billerId: b.billerId, customerRefNumber: trimmed },
      {
        onSuccess: (r) => setResult(r),
        onError: (e) => {
          // Biller masuk maintenance setelah halaman dibuka: muat ulang statusnya supaya halaman berganti ke banner perbaikan.
          if (errorCode(e) === 'BILLER_IN_MAINTENANCE') void biller.refetch();
          if (errorCode(e) === 'PARTNER_TIMEOUT') setFailure({ kind: 'timeout', origin: 'inquiry', at: formatTime(getNow()) });
          else setInquiryError(e);
        },
      }
    );
  }, [b, valid, trimmed, inquiry, biller]);

  const submit = useCallback(
    async (auth: BiometricAuthPayload, method: VerifyMethod) => {
      if (!b || !account) return;
      const m = await register.mutateAsync({ accountId: account.accountId, billerId: b.billerId, customerRefNumber: trimmed, billingCycleDay: billingDay, biometricAuth: auth });
      created.current = { mandateId: m.mandateId, method };
    },
    [b, account, trimmed, billingDay, register]
  );
  const onDone = () => {
    const c = created.current;
    if (!c) return;
    setSheet(false);
    router.replace({
      pathname: '/subsync/success',
      params: { mandateId: String(c.mandateId), method: c.method, verifiedAt: getNow().toISOString(), reminder: reminderLabel(reminder) },
    });
  };

  const onFatal = (e: unknown) => {
    setSheet(false);
    const code = errorCode(e);
    if (code === 'PARTNER_TIMEOUT') setFailure({ kind: 'timeout', origin: 'register', at: formatTime(getNow()) });
    else if (code === 'MANDATE_ALREADY_EXISTS') setFailure({ kind: 'duplicate', origin: 'register', at: formatTime(getNow()) });
    else {
      if (code === 'BILLER_IN_MAINTENANCE') void biller.refetch();
      toast.show(errorMessage(e), 'error');
    }
  };

  const existing = (mandates.data ?? []).find((m) => m.billerId === billerId && m.customerRefNumber === trimmed && m.status !== 'TERMINATED');
  const goExisting = () => (existing ? router.replace({ pathname: '/subsync/[mandateId]', params: { mandateId: String(existing.mandateId) } }) : router.replace('/subsync'));

  const retry = () => {
    if (failure?.origin === 'register') {
      setFailure(null);
      setSheet(true);
    } else check();
  };

  const saveManualReminder = async () => {
    if (!b) return;
    // be-spec/BE-13.md (BE d8bc68d): pengingat benar-benar disimpan BE dan dikirim scheduler. Konfirmasi hanya
    // ditampilkan bila tersimpan; server lama (NOT_IMPLEMENTED) atau error lain → pesan error, bukan "dicatat".
    try {
      await manualReminder.mutateAsync({ billerId: b.billerId, customerRefNumber: trimmed, dueDay: billingDay });
    } catch (e) {
      if (errorCode(e) === 'MANUAL_REMINDER_ALREADY_EXISTS') {
        toast.show(errorMessage(e), 'info');
        router.dismissTo('/subsync');
        return;
      }
      return void toast.show(errorMessage(e), 'error');
    }
    toast.show(`Pengingat manual dicatat. Kami ingatkan ${reminderLabel(reminder)} sebelum tanggal tagih.`);
    router.dismissTo('/subsync');
  };

  const phase: 'input' | 'result' | 'error' = failure ? 'error' : result ? 'result' : 'input';
  const canContinue = phase === 'result' && !!account && agree;
  const summaryDue = `${billingDay} · ${formatRp(unitAmount)}`;

  return (
    <KeyboardAvoidingView style={[styles.root, { paddingTop: insets.top }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <AppBar title="Aktivasi Autodebet" back />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {biller.isLoading ? (
          <View style={{ gap: 16 }}>
            <View style={styles.head}>
              <Skeleton width={56} height={56} rounded={radius.tile} />
              <View style={{ gap: 8, flex: 1 }}>
                <Skeleton width="50%" height={18} />
                <Skeleton width="70%" height={12} />
              </View>
            </View>
            <Skeleton height={52} rounded={radius.input} />
          </View>
        ) : biller.isError || !b || !input ? (
          <Banner tone="danger" title="Layanan tidak ditemukan" message={biller.isError ? errorDetail(biller.error) : 'Layanan ini tidak tersedia.'} actionLabel="Kembali ke katalog" onAction={() => router.back()} />
        ) : b.status !== 'ACTIVE' ? (
          <Banner tone="warning" title={`${b.displayName} sedang perbaikan`} message={maintenanceMessage(b, getNow())} actionLabel="Kembali ke katalog" onAction={() => router.back()} />
        ) : (
          <View style={{ gap: 20 }}>
            <View style={styles.head}>
              <BillerLogo category={b.category} billerCode={b.billerCode} size={56} />
              <View style={{ flex: 1 }}>
                <Text variant="h3" numberOfLines={1}>
                  {b.displayName}
                </Text>
                <Text variant="bodySm" color={palette.gray600}>
                  {billerSubtitle(b)}
                </Text>
              </View>
            </View>

            <View>
              <TextInput
                label={input.label}
                value={ref}
                onChangeText={(v) => {
                  setRef(v);
                  if (result || failure || inquiryError) reset();
                }}
                placeholder={input.placeholder}
                keyboardType={input.keyboardType}
                autoCapitalize="none"
                autoCorrect={false}
                editable={phase !== 'error'}
                valid={valid && phase !== 'error' && !refRejected}
                helper={phase === 'error' ? `${input.okMessage}. Menunggu verifikasi ke ${b.displayName.split(' ')[0]}.` : valid && !refRejected ? input.okMessage : undefined}
                error={touched && !valid ? input.badMessage : refRejected ? errorMessage(inquiryError) : undefined}
                returnKeyType="search"
                onSubmitEditing={check}
              />
            </View>

            {phase === 'input' && !inquiry.isPending ? (
              inquiryError && !refRejected ? (
                <InquiryErrorBanner e={inquiryError} billerName={b.displayName} onChangeId={reset} onRetry={check} />
              ) : (
                <Card elevated style={styles.callout}>
                  <Icon name="info" size={20} color={palette.gray600} />
                  <Text variant="bodySm" style={{ flex: 1 }}>
                    {input.isEmail ? `Gunakan email yang terdaftar di akun ${b.displayName.split(' ')[0]} kamu.` : `Masukkan ID pelanggan ${b.displayName.split(' ')[0]} sesuai tagihanmu.`} Kami akan mengecek tagihan dan nominalnya di langkah berikutnya.
                  </Text>
                </Card>
              )
            ) : null}

            {inquiry.isPending ? (
              <Card elevated style={{ padding: 16, gap: 12 }}>
                <Skeleton width="40%" height={12} />
                <Skeleton width="60%" height={20} />
                <Skeleton width="45%" height={14} />
                <Skeleton height={14} />
                <Skeleton height={14} />
              </Card>
            ) : null}

            {phase === 'error' && failure ? (
              <ErrorBlock failure={failure} billerName={b.displayName} reminder={reminderLabel(reminder)} />
            ) : null}

            {phase === 'result' && result ? (
              <>
                <Card elevated style={{ padding: 16 }}>
                  <View style={styles.rowBetween}>
                    <Text variant="caption" color={palette.gray600}>
                      Hasil cek tagihan
                    </Text>
                    <StatusChip label="Ditemukan" tone="success" />
                  </View>
                  <Text variant="title" style={{ marginTop: 10 }}>
                    {result.customerName ?? 'Pelanggan'}
                  </Text>
                  <Text variant="bodySm" color={palette.gray600}>
                    {b.displayName}
                  </Text>
                  <View style={{ marginTop: 12, gap: 8 }}>
                    <KV k={b.billingNature === 'FIXED' ? 'Nominal' : 'Estimasi nominal'} v={`${b.billingNature === 'FIXED' ? '' : '±'}${formatRp(result.amount)}`} bold />
                    <KV k="Ditagih" v={`Tiap tgl ${billingDay}`} bold />
                  </View>
                  {b.billingNature === 'DYNAMIC' ? (
                    <Text variant="caption" color={palette.gray600} style={{ marginTop: 10 }}>
                      Nominal resmi dikirim biller menjelang jatuh tempo, lalu kami kabari lewat notifikasi.
                    </Text>
                  ) : null}
                </Card>

                <View style={{ gap: 12 }}>
                  <Text variant="title">Sumber dana</Text>
                  {accounts.isLoading ? (
                    <Skeleton height={64} rounded={radius.alert} />
                  ) : accounts.isError ? (
                    <Banner tone="danger" message={errorMessage(accounts.error)} actionLabel="Coba lagi" onAction={() => void accounts.refetch()} />
                  ) : (
                    accountList.map((a, i) => (
                      <RadioCard key={a.accountId} selected={a.accountId === selectedId} onPress={() => setAccountId(a.accountId)}>
                        <View style={styles.rowBetween}>
                          <View style={{ flex: 1 }}>
                            <Text variant="title" numberOfLines={1}>
                              {formatAccountType(a.accountType)} {maskAccount(a.accountNumber)}
                            </Text>
                            <Text variant="caption" color={palette.gray600}>
                              Saldo {formatRp(a.balance)}
                            </Text>
                          </View>
                          {i === 0 ? <StatusChip label="Utama" tone="neutral" /> : null}
                        </View>
                      </RadioCard>
                    ))
                  )}
                </View>

                {/* Q6: pengingat hanya global; baris ini read-only dengan tautan ke M-10. */}
                <Card elevated style={styles.reminder}>
                  <Icon name="bell" size={20} />
                  <View style={{ flex: 1 }}>
                    <Text variant="bodySm" style={styles.bold}>
                      Pengingat: {reminderLabel(reminder)}
                      {reminder === 'off' ? '' : ' · 05.00 WIB'}
                    </Text>
                    <Text variant="caption" color={palette.gray600}>
                      Peringatan tarif naik: {prefs.data?.alertOnPriceHike === false ? 'nonaktif' : 'aktif'}
                    </Text>
                  </View>
                  <Button label="Ubah" variant="textLink" size="S" fullWidth={false} onPress={() => router.push('/subsync/settings')} />
                </Card>

                <Card elevated style={{ padding: 16, gap: 10 }}>
                  <KV k="Nominal" v={`${b.billingNature === 'FIXED' ? '' : '±'}${formatRp(result.amount)}`} />
                  <KV k="Biaya admin" v={formatRp(result.bniFee)} />
                  <View style={styles.sep} />
                  <KV k="Total per bulan" v={`${b.billingNature === 'FIXED' ? '' : '±'}${formatRp(result.totalPayable)}`} bold />
                </Card>

                <Checkbox checked={agree} onChange={setAgree} label="Saya memberi kuasa BNI mendebet rekening ini setiap bulan sesuai tagihan." />
              </>
            ) : null}
          </View>
        )}
      </ScrollView>

      {b && b.status === 'ACTIVE' ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
          {phase === 'input' ? (
            <Button label="Cek Tagihan" icon="search" size="L" disabled={!valid} loading={inquiry.isPending} onPress={check} />
          ) : phase === 'result' ? (
            <Button label="Lanjut Verifikasi" size="L" disabled={!canContinue} onPress={() => setSheet(true)} />
          ) : failure?.kind === 'timeout' ? (
            <View style={{ gap: 12 }}>
              <Button label="Coba Hubungkan Ulang" icon="refresh" size="L" loading={inquiry.isPending} onPress={retry} />
              <Button label="Simpan Sebagai Pengingat Manual" icon="bellPlus" variant="outline" size="L" loading={manualReminder.isPending} onPress={() => void saveManualReminder()} />
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              <Button label="Lihat Langganan" size="L" onPress={goExisting} />
              <Button label="Kembali ke Katalog" variant="outline" size="L" onPress={() => router.back()} />
            </View>
          )}
        </View>
      ) : null}

      {b && result && account ? (
        <ConfirmMandateSheet
          visible={sheet}
          summary={{
            billerName: b.displayName,
            customerRef: trimmed,
            accountLabel: `${formatAccountType(account.accountType).replace(/^BNI /, '')} ${maskAccount(account.accountNumber)}`,
            dueAndAmount: summaryDue,
            reminder: reminderLabel(reminder),
          }}
          submit={submit}
          onDone={onDone}
          onClose={() => setSheet(false)}
          onFatal={onFatal}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

function ErrorBlock({ failure, billerName, reminder }: { failure: Failure; billerName: string; reminder: string }) {
  if (failure.kind === 'timeout') {
    return (
      <>
        <ActivationErrorCard
          kind="timeout"
          time={failure.at}
          title={`${billerName} sedang tidak bisa dihubungi`}
          message={`Sistem ${billerName} sedang maintenance atau tidak merespons, jadi ID pelangganmu belum bisa diperiksa. Ini bukan kesalahan di ID yang kamu isi.`}
        />
        <Banner tone="lime">
          <Text variant="bodySm">
            Pilih <Text variant="bodySm" style={styles.bold}>pengingat manual</Text>: kami ingatkan {reminder} sebelum tanggal tagih, kamu bayar sendiri sampai koneksi {billerName} pulih.
          </Text>
        </Banner>
      </>
    );
  }
  return (
    <ActivationErrorCard
      kind="duplicate"
      time={failure.at}
      title={`Autodebet ${billerName} sudah aktif`}
      message="Kamu sudah punya autodebet aktif untuk ID ini, jadi tidak perlu mendaftar lagi. Tidak ada dana yang terpotong."
    />
  );
}

function InquiryErrorBanner({ e, billerName, onChangeId, onRetry }: { e: unknown; billerName: string; onChangeId: () => void; onRetry: () => void }) {
  const code = errorCode(e);
  const rid = errorRequestId(e);
  // Mock: CUSTOMER_NOT_FOUND; BE asli: mitra menolak inquiry (PARTNER_INQUIRY_REJECTED).
  if (code === 'CUSTOMER_NOT_FOUND' || code === 'PARTNER_INQUIRY_REJECTED') {
    return <Banner tone="danger" title="ID tidak terdaftar" message={`Kami tidak menemukan tagihan untuk ID ini di ${billerName}. Periksa lagi ID-mu.`} actionLabel="Ubah ID" onAction={onChangeId} />;
  }
  return <Banner tone="danger" title="Tagihan belum bisa dicek" message={`${errorMessage(e)}${rid ? ` (ID: ${rid})` : ''}`} actionLabel="Coba lagi" onAction={onRetry} />;
}

function KV({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <View style={styles.rowBetween}>
      <Text variant="bodySm" color={palette.gray600}>
        {k}
      </Text>
      <Text variant={bold ? 'title' : 'bodySm'} style={{ fontVariant: ['tabular-nums'] }}>
        {v}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.gray25 },
  scroll: { paddingHorizontal: SCREEN_PADDING, paddingTop: 8, paddingBottom: 32 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  callout: { padding: 16, flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  reminder: { padding: 14, flexDirection: 'row', gap: 12, alignItems: 'center' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  sep: { height: 1, backgroundColor: palette.gray200 },
  bold: { fontFamily: 'PlusJakartaSans_700Bold' },
  footer: { paddingHorizontal: SCREEN_PADDING, paddingTop: 12, backgroundColor: palette.white, borderTopWidth: 1, borderTopColor: palette.gray200, ...shadow.xs },
});
