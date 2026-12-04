import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { accountsApi } from '../../src/api/accounts.api';
import {
  BillerCategory,
  billersApi,
  BillInquiryResult,
  CustomerBiller,
  validateCustomerRef,
} from '../../src/api/billers.api';
import { subscriptionsApi } from '../../src/api/subscriptions.api';
import {
  Badge,
  Card,
  ErrorBanner,
  FormInput,
  InfoBanner,
  PrimaryButton,
} from '../../src/components/ui';
import { useAuth } from '../../src/context/AuthContext';
import {
  biometricService,
  isNativeBiometricsSupported,
} from '../../src/services/biometric.service';
import { tokenStorage } from '../../src/services/token-storage';
import { COLORS } from '../../src/theme/colors';
import { formatIdr, isBalanceSufficient } from '../../src/utils/money';

const CATEGORIES: Array<{ label: string; value?: BillerCategory }> = [
  { label: 'All' },
  { label: 'Streaming', value: 'STREAMING' },
  { label: 'Utilities', value: 'UTILITIES' },
  { label: 'SaaS', value: 'SAAS' },
  { label: 'Telco', value: 'TELCO' },
];

export default function NewSubscriptionScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [category, setCategory] = useState<BillerCategory | undefined>(undefined);
  const [search, setSearch] = useState('');
  const [selectedBiller, setSelectedBiller] = useState<CustomerBiller | null>(null);

  const [customerRefNumber, setCustomerRefNumber] = useState('');
  const [inquiryResult, setInquiryResult] = useState<BillInquiryResult | null>(null);
  const [inquiring, setInquiring] = useState(false);

  const [selectedAccountId, setSelectedAccountId] = useState<number | null>(null);
  const [billingDayText, setBillingDayText] = useState('25');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [biometricEnrolled, setBiometricEnrolled] = useState<boolean>(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        if (!isNativeBiometricsSupported()) {
          if (active) setBiometricEnrolled(false);
          return;
        }
        const [hasKeys, enrolledUserId] = await Promise.all([
          biometricService.hasLocalKeys(),
          tokenStorage.getBiometricEnrolledUserId(),
        ]);
        if (active) {
          setBiometricEnrolled(hasKeys && user !== null && enrolledUserId === user.userId);
        }
      })();
      return () => {
        active = false;
      };
    }, [user])
  );

  const billersQuery = useQuery({
    queryKey: ['billers', category ?? 'ALL', search.trim()],
    queryFn: () =>
      billersApi.list({
        status: 'ACTIVE',
        category,
        search: search.trim() || undefined,
        limit: 50,
      }),
  });

  const accountsQuery = useQuery({
    queryKey: ['accounts', 'me', 'ACTIVE'],
    queryFn: () => accountsApi.getMyAccounts('ACTIVE'),
  });

  const billers = billersQuery.data?.items ?? [];
  const activeAccounts = accountsQuery.data ?? [];

  useEffect(() => {
    if (selectedAccountId === null && activeAccounts.length > 0) {
      setSelectedAccountId(activeAccounts[0].accountId);
    }
  }, [activeAccounts, selectedAccountId]);

  const refIsValid = useMemo(() => {
    if (!selectedBiller || !customerRefNumber.trim()) return true;
    return validateCustomerRef(customerRefNumber, selectedBiller.regexValidator);
  }, [customerRefNumber, selectedBiller]);

  const parsedBillingDay = Number(billingDayText);
  const billingDayValid =
    Number.isInteger(parsedBillingDay) && parsedBillingDay >= 1 && parsedBillingDay <= 31;

  const handleSelectBiller = (b: CustomerBiller) => {
    setSelectedBiller(b);
    setInquiryResult(null);
    setError(null);
  };

  const handleInquiry = async () => {
    if (!selectedBiller) return;
    setError(null);
    setInquiryResult(null);

    if (!validateCustomerRef(customerRefNumber, selectedBiller.regexValidator)) {
      setError(
        new Error(
          `Customer reference does not match biller pattern (${selectedBiller.regexValidator ?? '1..100 chars'}).`
        )
      );
      return;
    }

    setInquiring(true);
    try {
      const result = await billersApi.inquiry(selectedBiller.billerId, customerRefNumber);
      setInquiryResult(result);
    } catch (err) {
      setError(err);
    } finally {
      setInquiring(false);
    }
  };

  const handleConfirmWithBiometrics = async () => {
    setError(null);
    if (!selectedBiller) {
      setError(new Error('Please select a biller first.'));
      return;
    }
    if (!inquiryResult) {
      setError(new Error('Please run "Verify & Check Bill" before authorizing.'));
      return;
    }
    if (!selectedAccountId) {
      setError(new Error('An ACTIVE BNI funding account is required.'));
      return;
    }
    if (!billingDayValid) {
      setError(new Error('Billing cycle day must be an integer between 1 and 31.'));
      return;
    }

    setSubmitting(true);
    try {
      // Request challenge + sign with hardware biometric key.
      // CRITICAL: Never call /auth/biometrics/verify before POST /subscriptions.
      const biometricAuth = await biometricService.signChallengeForMandate(
        `Authorize ${selectedBiller.displayName} (${formatIdr(inquiryResult.totalPayable)}/mo)`,
        user?.userId
      );

      const mandate = await subscriptionsApi.register({
        accountId: selectedAccountId,
        billerId: selectedBiller.billerId,
        customerRefNumber: customerRefNumber.trim(),
        billingCycleDay: parsedBillingDay,
        biometricAuth,
      });

      await queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
      router.replace(`/subscriptions/${mandate.mandateId}`);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const nativeBioAvailable = isNativeBiometricsSupported();

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {!nativeBioAvailable ? (
        <InfoBanner
          tone="warning"
          title="Expo Development Build Required"
          body="Mandate registration requires a cryptographic signature from react-native-biometrics. Run an Expo Development Build (npx expo run:android or eas build --profile development) to complete Step 4."
        />
      ) : null}

      <ErrorBanner error={error} />

      {/* STEP 1: Biller Selection */}
      <Card style={styles.sectionCard}>
        <Text style={styles.stepTitle}>1. Select Biller</Text>

        <FormInput
          label="Search Biller"
          value={search}
          onChangeText={setSearch}
          placeholder="Spotify, Netflix, PLN, IndiHome..."
        />

        <View style={styles.chipRow}>
          {CATEGORIES.map((c) => {
            const active = c.value === category;
            return (
              <TouchableOpacity
                key={c.label}
                onPress={() => setCategory(c.value)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{c.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {billers.map((b) => {
          const isSelected = selectedBiller?.billerId === b.billerId;
          return (
            <TouchableOpacity
              key={b.billerId}
              activeOpacity={0.75}
              onPress={() => handleSelectBiller(b)}
              style={[styles.selectRow, isSelected && styles.selectRowActive]}
            >
              <View style={styles.flex}>
                <Text style={styles.selectTitle}>{b.displayName}</Text>
                <Text style={styles.selectSub}>
                  {b.category} • {b.billingNature} •{' '}
                  {b.billingNature === 'FIXED'
                    ? `${formatIdr(b.totalEstimated)} (incl. fee)`
                    : `BNI Fee ${formatIdr(b.bniFee)}`}
                </Text>
              </View>
              <Badge label={isSelected ? 'Selected' : b.billerCode} tone={isSelected ? 'teal' : 'neutral'} />
            </TouchableOpacity>
          );
        })}
      </Card>

      {/* STEP 2: Customer Reference & Bill Inquiry */}
      {selectedBiller ? (
        <Card style={styles.sectionCard}>
          <Text style={styles.stepTitle}>2. Customer Reference & Bill Inquiry</Text>

          <FormInput
            label={`${selectedBiller.displayName} Reference / Subscriber ID`}
            value={customerRefNumber}
            onChangeText={(val) => {
              setCustomerRefNumber(val);
              setInquiryResult(null);
            }}
            placeholder={
              selectedBiller.category === 'STREAMING'
                ? 'dimas.aditya@gmail.com'
                : '512345678901'
            }
            autoCapitalize="none"
            error={
              customerRefNumber.trim() && !refIsValid
                ? 'Does not match expected biller format.'
                : undefined
            }
            hint={
              selectedBiller.regexValidator
                ? `Validator: ${selectedBiller.regexValidator}`
                : undefined
            }
          />

          <PrimaryButton
            title="Verify & Check Bill"
            variant="outline"
            onPress={handleInquiry}
            loading={inquiring}
            disabled={!customerRefNumber.trim()}
          />

          {inquiryResult ? (
            <View style={styles.inquiryBox}>
              <Text style={styles.inquiryHeading}>Bill Inquiry Result</Text>
              {inquiryResult.customerName ? (
                <Text style={styles.inquiryLine}>Subscriber: {inquiryResult.customerName}</Text>
              ) : null}
              <Text style={styles.inquiryLine}>
                Bill Amount: {formatIdr(inquiryResult.amount)}
              </Text>
              <Text style={styles.inquiryLine}>BNI Fee: {formatIdr(inquiryResult.bniFee)}</Text>
              <Text style={styles.inquiryTotal}>
                Total Payable: {formatIdr(inquiryResult.totalPayable)}
              </Text>
            </View>
          ) : null}
        </Card>
      ) : null}

      {/* STEP 3: Funding Account & Billing Cycle Day */}
      {selectedBiller && inquiryResult ? (
        <Card style={styles.sectionCard}>
          <Text style={styles.stepTitle}>3. Funding Account & Billing Day</Text>

          {activeAccounts.length === 0 ? (
            <InfoBanner
              tone="warning"
              title="No ACTIVE Funding Accounts"
              body="You cannot register a mandate without an ACTIVE BNI account. Sign in with seeded user dimas.aditya@gmail.com or provision a row in Oracle ACCOUNTS."
            />
          ) : (
            activeAccounts.map((acc) => {
              const selected = acc.accountId === selectedAccountId;
              const sufficient = isBalanceSufficient(acc.balance, inquiryResult.totalPayable);
              return (
                <TouchableOpacity
                  key={acc.accountId}
                  onPress={() => setSelectedAccountId(acc.accountId)}
                  style={[styles.selectRow, selected && styles.selectRowActive]}
                >
                  <View style={styles.flex}>
                    <Text style={styles.selectTitle}>
                      {acc.accountType} ({acc.accountNumber})
                    </Text>
                    <Text style={styles.selectSub}>Balance: {formatIdr(acc.balance)}</Text>
                  </View>
                  <Badge
                    label={sufficient ? (selected ? 'Selected' : 'Sufficient') : 'Low Balance'}
                    tone={sufficient ? (selected ? 'teal' : 'success') : 'warning'}
                  />
                </TouchableOpacity>
              );
            })
          )}

          <View style={styles.dayWrap}>
            <FormInput
              label="Monthly Billing Day (1–31)"
              value={billingDayText}
              onChangeText={setBillingDayText}
              keyboardType="number-pad"
              maxLength={2}
              error={billingDayText && !billingDayValid ? 'Enter a day between 1 and 31' : undefined}
              hint="Days 29–31 automatically clamp to the last day of shorter months (e.g. Feb 28)."
            />
          </View>
        </Card>
      ) : null}

      {/* STEP 4: Biometric Consent */}
      {selectedBiller && inquiryResult && activeAccounts.length > 0 ? (
        <Card style={styles.sectionCard}>
          <Text style={styles.stepTitle}>4. Biometric Mandate Consent</Text>
          <Text style={styles.consentBody}>
            Authorizing requests a single-use 120s challenge from core-be, prompts Face ID /
            Fingerprint to sign it with your hardware key, and submits POST /api/v1/subscriptions.
          </Text>

          {nativeBioAvailable && !biometricEnrolled ? (
            <View style={styles.enrollGuardBox}>
              <InfoBanner
                tone="warning"
                title="Biometrics Not Enrolled"
                body="Enroll your device biometric key first before authorizing auto-debit mandates."
              />
              <PrimaryButton
                title="Go to Biometrics Setup"
                variant="outline"
                onPress={() => router.push('/(tabs)/biometrics')}
                style={styles.setupBtn}
              />
            </View>
          ) : null}

          <PrimaryButton
            title={`Authorize ${formatIdr(inquiryResult.totalPayable)}/mo with Biometrics`}
            variant="accent"
            onPress={handleConfirmWithBiometrics}
            loading={submitting}
            disabled={!nativeBioAvailable || !selectedAccountId || !billingDayValid}
          />
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 44 },
  flex: { flex: 1, paddingRight: 8 },
  sectionCard: { marginBottom: 16 },
  stepTitle: { fontSize: 16, fontWeight: '800', color: COLORS.primary, marginBottom: 12 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  chipTextActive: { color: '#FFFFFF' },
  selectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
    backgroundColor: COLORS.surface,
  },
  selectRowActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  selectTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  selectSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  inquiryBox: {
    marginTop: 14,
    padding: 12,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: '#C5E4E7',
  },
  inquiryHeading: { fontSize: 13, fontWeight: '700', color: COLORS.primaryDark, marginBottom: 4 },
  inquiryLine: { fontSize: 13, color: COLORS.text, marginTop: 2 },
  inquiryTotal: { fontSize: 15, fontWeight: '800', color: COLORS.primary, marginTop: 6 },
  dayWrap: { marginTop: 10 },
  consentBody: { fontSize: 13, lineHeight: 19, color: COLORS.textMuted, marginBottom: 14 },
  enrollGuardBox: { marginBottom: 12 },
  setupBtn: { marginTop: 2 },
});
