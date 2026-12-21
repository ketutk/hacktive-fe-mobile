import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { BiometricAuthPayload } from '../../../src/api/biometrics.api';
import type { BillInquiryResult } from '../../../src/api/billers.api';
import { validateCustomerRef } from '../../../src/api/billers.api';
import { billerSubtitle, billingDayFor, maintenanceMessage, refInputFor } from '../../../src/features/subsync/activation';
import { maskAccount } from '../../../src/features/subsync/derive';
import { useAccounts, useBiller, useCreateManualReminder, useInquiry, useMandates, usePreferences, useRegisterMandate } from '../../../src/hooks/queries';
import { palette, radius, space } from '../../../src/theme';
import { AppBar, Banner, Card, Checkbox, Icon, Skeleton, Text, TextInput, useToast } from '../../../src/ui';
import type { ActivationErrorKind } from '../../../src/ui/molecules/subsync/ActivationErrorCard';
import { BillerHeader } from '../../../src/ui/molecules/subsync/BillerHeader';
import { FeeSummaryCard } from '../../../src/ui/molecules/subsync/FeeSummaryCard';
import { InquiryResultCard } from '../../../src/ui/molecules/subsync/InquiryResultCard';
import { ReminderSummaryRow } from '../../../src/ui/molecules/subsync/ReminderSummaryRow';
import { AccountPicker } from '../../../src/ui/organisms/subsync/AccountPicker';
import { ActivationActionBar, type ActivationPhase } from '../../../src/ui/organisms/subsync/ActivationActionBar';
import { ActivationFailure, InquiryErrorBanner } from '../../../src/ui/organisms/subsync/ActivationFeedback';
import { ConfirmMandateSheet, type VerifyMethod } from '../../../src/ui/organisms/subsync/ConfirmMandateSheet';
import { ScreenTemplate } from '../../../src/ui/templates';
import { getNow } from '../../../src/utils/clock';
import { formatTime } from '../../../src/utils/date';
import { errorCode, errorDetail, errorMessage, isFieldError } from '../../../src/utils/errors';
import { formatAccountType } from '../../../src/utils/format';
import { formatRp } from '../../../src/utils/money';
import { DEFAULT_REMINDER, reminderLabel, toReminderChoice } from '../../../src/utils/reminder';

type Failure = { kind: ActivationErrorKind; origin: 'inquiry' | 'register'; at: string };

/**
 * M-06 Form Aktivasi Autodebet · Figma 23-19577 (langkah 1) & 2-733 (langkah 2), M-07 sheet, M-17/M-18 error.
 * Container: mesin fase input → result → error, query/mutasi, dan navigasi. Tampilan per fase ada di
 * molecule/organism `subsync/*`; kerangka ScreenTemplate `keyboard` agar CTA footer naik di atas keyboard.
 */
export default function ActivateScreen() {
  const router = useRouter();
  const toast = useToast();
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

  const phase: ActivationPhase = failure ? 'error' : result ? 'result' : 'input';
  const canContinue = phase === 'result' && !!account && agree;
  const summaryDue = `${billingDay} · ${formatRp(unitAmount)}`;
  const approx = b?.billingNature === 'FIXED' ? '' : '±';
  const brand = b ? b.displayName.split(' ')[0] : '';

  return (
    <ScreenTemplate
      keyboard
      header={<AppBar title="Aktivasi Autodebet" back />}
      gap={20}
      contentStyle={styles.content}
      footerBackground={palette.white}
      footer={
        b && b.status === 'ACTIVE' ? (
          <ActivationActionBar
            phase={phase}
            failureKind={failure?.kind}
            canCheck={valid}
            checking={inquiry.isPending}
            canContinue={canContinue}
            savingReminder={manualReminder.isPending}
            onCheck={check}
            onContinue={() => setSheet(true)}
            onRetry={retry}
            onSaveReminder={() => void saveManualReminder()}
            onViewExisting={goExisting}
            onBackToCatalog={() => router.back()}
          />
        ) : undefined
      }
    >
      {biller.isLoading ? (
        <View style={styles.loading} accessibilityLabel="Memuat" accessibilityRole="progressbar">
          <View style={styles.head}>
            <Skeleton width={56} height={56} rounded={radius.tile} />
            <View style={styles.headLines}>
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
        <>
          <BillerHeader category={b.category} billerCode={b.billerCode} name={b.displayName} subtitle={billerSubtitle(b)} />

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
            helper={phase === 'error' ? `${input.okMessage}. Menunggu verifikasi ke ${brand}.` : valid && !refRejected ? input.okMessage : undefined}
            error={touched && !valid ? input.badMessage : refRejected ? errorMessage(inquiryError) : undefined}
            returnKeyType="search"
            onSubmitEditing={check}
          />

          {phase === 'input' && !inquiry.isPending ? (
            inquiryError && !refRejected ? (
              <InquiryErrorBanner error={inquiryError} billerName={b.displayName} onChangeId={reset} onRetry={check} />
            ) : (
              <Card elevated style={styles.callout}>
                <Icon name="info" size={20} color={palette.gray600} />
                <Text variant="bodySm" style={styles.flex}>
                  {input.isEmail ? `Gunakan email yang terdaftar di akun ${brand} kamu.` : `Masukkan ID pelanggan ${brand} sesuai tagihanmu.`} Kami akan mengecek tagihan dan nominalnya di langkah berikutnya.
                </Text>
              </Card>
            )
          ) : null}

          {inquiry.isPending ? (
            <Card elevated style={styles.pending}>
              <Skeleton width="40%" height={12} />
              <Skeleton width="60%" height={20} />
              <Skeleton width="45%" height={14} />
              <Skeleton height={14} />
              <Skeleton height={14} />
            </Card>
          ) : null}

          {phase === 'error' && failure ? <ActivationFailure kind={failure.kind} time={failure.at} billerName={b.displayName} reminder={reminderLabel(reminder)} /> : null}

          {phase === 'result' && result ? (
            <>
              <InquiryResultCard
                customerName={result.customerName ?? 'Pelanggan'}
                billerName={b.displayName}
                amount={`${approx}${formatRp(result.amount)}`}
                dynamic={b.billingNature === 'DYNAMIC'}
                billingDay={billingDay}
              />
              <AccountPicker
                accounts={accountList}
                loading={accounts.isLoading}
                errorText={accounts.isError ? errorMessage(accounts.error) : null}
                onRetry={() => void accounts.refetch()}
                selectedId={selectedId}
                onSelect={setAccountId}
              />
              {/* Q6: pengingat hanya global; baris ini read-only dengan tautan ke M-10. */}
              <ReminderSummaryRow
                title={`Pengingat: ${reminderLabel(reminder)}${reminder === 'off' ? '' : ' · 05.00 WIB'}`}
                subtitle={`Peringatan tarif naik: ${prefs.data?.alertOnPriceHike === false ? 'nonaktif' : 'aktif'}`}
                onChange={() => router.push('/subsync/settings')}
              />
              <FeeSummaryCard amount={`${approx}${formatRp(result.amount)}`} fee={formatRp(result.bniFee)} total={`${approx}${formatRp(result.totalPayable)}`} />
              <Checkbox checked={agree} onChange={setAgree} label="Saya memberi kuasa BNI mendebet rekening ini setiap bulan sesuai tagihan." />
            </>
          ) : null}
        </>
      )}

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
    </ScreenTemplate>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: space[2] },
  loading: { gap: space[4] },
  head: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  headLines: { gap: space[2], flex: 1 },
  callout: { padding: space[4], flexDirection: 'row', gap: space[3], alignItems: 'flex-start' },
  pending: { padding: space[4], gap: space[3] },
  flex: { flex: 1 },
});
