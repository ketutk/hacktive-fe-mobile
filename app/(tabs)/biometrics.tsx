import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import {
  Badge,
  Card,
  ErrorBanner,
  InfoBanner,
  PrimaryButton,
} from '../../src/components/ui';
import { useAuth } from '../../src/context/AuthContext';
import {
  BiometricCapability,
  biometricService,
  LocalAuthAvailability,
} from '../../src/services/biometric.service';
import { tokenStorage } from '../../src/services/token-storage';
import { COLORS } from '../../src/theme/colors';

export default function BiometricsScreen() {
  const { user } = useAuth();
  const [hw, setHw] = useState<BiometricCapability | null>(null);
  const [localAuth, setLocalAuth] = useState<LocalAuthAvailability | null>(null);
  const [deviceId, setDeviceId] = useState<string>('');
  const [keysExist, setKeysExist] = useState(false);
  const [enrolledUserId, setEnrolledUserId] = useState<number | null>(null);
  const [appLockEnabled, setAppLockEnabled] = useState(false);

  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadState = useCallback(async () => {
    setRefreshing(true);
    try {
      const [hwRes, localRes, devId, hasKeys, bioUser, lockFlag] = await Promise.all([
        biometricService.checkHardware(),
        biometricService.checkLocalAuthAvailability(),
        tokenStorage.getOrCreateDeviceId(),
        biometricService.hasLocalKeys(),
        tokenStorage.getBiometricEnrolledUserId(),
        tokenStorage.getAppLockEnabled(),
      ]);
      setHw(hwRes);
      setLocalAuth(localRes);
      setDeviceId(devId);
      setKeysExist(hasKeys);
      setEnrolledUserId(bioUser);
      setAppLockEnabled(lockFlag);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const handleEnroll = async () => {
    setError(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      const res = await biometricService.enrollDevice(user?.userId);
      setStatusMsg(
        `Enrolled hardware public key successfully (biometricId #${res.biometricId}, deviceId: ${res.deviceId}).`
      );
      await loadState();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleTestVerify = async () => {
    setError(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      const res = await biometricService.testBiometricVerification(user?.userId);
      setStatusMsg(
        `Signature verified by backend! Assertion token issued (${res.biometricAssertionToken.slice(0, 28)}...).`
      );
      await loadState();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    setError(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      await biometricService.disableBiometrics();
      setStatusMsg('Biometric key revoked on server and deleted from device Keystore/Secure Enclave.');
      await loadState();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAppLock = async (next: boolean) => {
    setError(null);
    if (next) {
      const ok = await biometricService.promptLocalAppUnlock(
        'Confirm biometrics to enable App Unlock'
      );
      if (!ok) {
        setError(new Error('Biometric verification failed or is unavailable on this device.'));
        return;
      }
    }
    await tokenStorage.setAppLockEnabled(next);
    setAppLockEnabled(next);
  };

  const enrolledForCurrentUser =
    keysExist && user !== null && enrolledUserId === user.userId;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadState} />}
    >
      {hw && !hw.nativeModuleAvailable ? (
        <InfoBanner
          tone="warning"
          title="Expo Development Build Required for Cryptographic Signing"
          body="You appear to be running in Expo Go or Web where ReactNativeBiometrics is unavailable. Build a Dev Client (npx expo run:android or eas build --profile development) to test Flow A hardware key enrollment and mandate signing."
        />
      ) : null}

      {statusMsg ? (
        <InfoBanner tone="success" title="Biometric Action Succeeded" body={statusMsg} />
      ) : null}

      <ErrorBanner error={error} />

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>Flow A: Mandate Consent (Hardware Keypair)</Text>
        <Text style={styles.cardSub}>
          Generates an RSA-2048 keypair in Android Keystore / iOS Secure Enclave and registers the
          SPKI public key with POST /api/v1/auth/biometrics/enroll.
        </Text>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Hardware Sensor</Text>
          <Badge
            label={hw?.available ? `${hw.biometryType ?? 'Available'}` : 'Unavailable'}
            tone={hw?.available ? 'success' : 'danger'}
          />
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Local Hardware Key</Text>
          <Badge
            label={enrolledForCurrentUser ? 'Enrolled for Current User' : keysExist ? 'Key Present (Other/Unknown User)' : 'Not Enrolled'}
            tone={enrolledForCurrentUser ? 'success' : keysExist ? 'warning' : 'neutral'}
          />
        </View>

        <Text style={styles.deviceIdLabel}>Device ID: {deviceId || '...'}</Text>

        <View style={styles.btnStack}>
          <PrimaryButton
            title={enrolledForCurrentUser ? 'Re-Enroll / Rotate Keypair' : 'Enroll Device Biometrics'}
            onPress={handleEnroll}
            loading={busy}
            disabled={!hw?.nativeModuleAvailable}
          />
          <PrimaryButton
            title="Test Biometric Challenge & Verify"
            variant="outline"
            onPress={handleTestVerify}
            loading={busy}
            disabled={!hw?.nativeModuleAvailable}
          />
          <PrimaryButton
            title="Revoke Biometric Key"
            variant="danger"
            onPress={handleRevoke}
            loading={busy}
            disabled={!hw?.nativeModuleAvailable}
          />
        </View>
      </Card>

      <Card style={styles.card}>
        <View style={styles.switchRow}>
          <View style={styles.flex}>
            <Text style={styles.cardTitle}>Flow B: Local Biometric App Unlock</Text>
            <Text style={styles.cardSub}>
              Uses expo-local-authentication to prompt Face ID / Fingerprint before unlocking your
              stored session on app launch.
            </Text>
          </View>
          <Switch
            value={appLockEnabled}
            onValueChange={handleToggleAppLock}
            disabled={!localAuth?.hasHardware || !localAuth?.isEnrolled}
            trackColor={{ false: COLORS.border, true: COLORS.primary }}
          />
        </View>
        {localAuth && (!localAuth.hasHardware || !localAuth.isEnrolled) ? (
          <Text style={styles.note}>
            Local OS biometrics are not configured on this device/simulator.
          </Text>
        ) : null}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 36 },
  card: { marginBottom: 16 },
  flex: { flex: 1, paddingRight: 12 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  cardSub: { fontSize: 13, lineHeight: 19, color: COLORS.textMuted, marginTop: 4, marginBottom: 12 },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEF3F5',
  },
  metaLabel: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  deviceIdLabel: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 8,
    marginBottom: 14,
  },
  btnStack: { gap: 10 },
  switchRow: { flexDirection: 'row', alignItems: 'center' },
  note: { fontSize: 12, color: COLORS.warning, marginTop: 6 },
});
