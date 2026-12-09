import * as LocalAuthentication from 'expo-local-authentication';
import { NativeModules, Platform } from 'react-native';
import ReactNativeBiometrics, { BiometryType } from 'react-native-biometrics';
import { BiometricAuthPayload, biometricsApi } from '../api/biometrics.api';
import { ApiError } from '../api/errors';
import { tokenStorage } from './token-storage';

const RSA_2048_SPKI_PREFIX_B64 = 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A';

export function isNativeBiometricsSupported(): boolean {
  return Platform.OS !== 'web' && Boolean(NativeModules?.ReactNativeBiometrics);
}

function getRnBiometrics(): ReactNativeBiometrics {
  if (!isNativeBiometricsSupported()) {
    throw new Error(
      'Hardware biometric key signing requires an Expo Development Build (not supported in Expo Go or Web).'
    );
  }
  return new ReactNativeBiometrics({ allowDeviceCredentials: false });
}

export function normalizePublicKeyToSpkiBase64(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (trimmed.includes('-----BEGIN PUBLIC KEY-----')) {
    return trimmed;
  }
  const clean = trimmed.replace(/\s+/g, '');
  if (clean.startsWith(RSA_2048_SPKI_PREFIX_B64) || clean.startsWith('MFkwEwYH')) {
    return clean;
  }
  if (clean.startsWith('MIIBCgKCAQEA')) {
    return `${RSA_2048_SPKI_PREFIX_B64}${clean}`;
  }
  return clean;
}

export function normalizeSignatureBase64(rawSignature: string): string {
  return rawSignature.replace(/\s+/g, '');
}

export interface BiometricCapability {
  nativeModuleAvailable: boolean;
  available: boolean;
  biometryType?: BiometryType;
  error?: string;
}

export interface LocalAuthAvailability {
  hasHardware: boolean;
  isEnrolled: boolean;
  supportedTypes: LocalAuthentication.AuthenticationType[];
}

export const biometricService = {
  async checkHardware(): Promise<BiometricCapability> {
    if (!isNativeBiometricsSupported()) {
      return {
        nativeModuleAvailable: false,
        available: false,
        error:
          'Native ReactNativeBiometrics module is not bundled (Expo Go / Web). Build an Expo Development Client to use hardware-backed cryptographic signing.',
      };
    }

    try {
      const rnBiometrics = getRnBiometrics();
      const res = await rnBiometrics.isSensorAvailable();
      return {
        nativeModuleAvailable: true,
        available: res.available,
        biometryType: res.biometryType,
        error: res.error,
      };
    } catch (err) {
      return {
        nativeModuleAvailable: true,
        available: false,
        error: err instanceof Error ? err.message : 'Unable to query biometric sensor',
      };
    }
  },

  async hasLocalKeys(): Promise<boolean> {
    if (!isNativeBiometricsSupported()) return false;
    try {
      const rnBiometrics = getRnBiometrics();
      const { keysExist } = await rnBiometrics.biometricKeysExist();
      return keysExist;
    } catch {
      return false;
    }
  },

  /**
   * Generates a hardware-backed RSA-2048 keypair and enrolls the public key with core-be.
   * Safe to re-run (backend upserts on (userId, deviceId)).
   */
  async enrollDevice(userId?: number): Promise<{ biometricId: number; deviceId: string }> {
    const hw = await this.checkHardware();
    if (!hw.nativeModuleAvailable) {
      throw new Error(hw.error ?? 'Expo Development Build required for biometric enrollment');
    }
    if (!hw.available) {
      throw new Error(hw.error ?? 'Biometric sensor is not available or enrolled on this device');
    }

    const rnBiometrics = getRnBiometrics();
    const deviceId = await tokenStorage.getOrCreateDeviceId();

    const { publicKey } = await rnBiometrics.createKeys();
    const spkiPublicKey = normalizePublicKeyToSpkiBase64(publicKey);

    const enrolled = await biometricsApi.enroll(deviceId, spkiPublicKey);
    if (userId !== undefined) {
      await tokenStorage.setBiometricEnrolledUserId(userId);
    }
    return { biometricId: enrolled.biometricId, deviceId: enrolled.deviceId };
  },

  /**
   * Requests a single-use challenge and prompts OS Face ID / Fingerprint to sign it.
   * Requires prior explicit device enrollment via enrollDevice() (never auto-enrolls).
   * NOTE: Do NOT call /biometrics/verify before POST /subscriptions with the returned payload.
   */
  async signChallengeForMandate(
    promptMessage: string,
    userId?: number
  ): Promise<BiometricAuthPayload> {
    const rnBiometrics = getRnBiometrics();
    const deviceId = await tokenStorage.getOrCreateDeviceId();

    const { keysExist } = await rnBiometrics.biometricKeysExist();
    const enrolledUserId = await tokenStorage.getBiometricEnrolledUserId();
    if (!keysExist || (userId !== undefined && enrolledUserId !== userId)) {
      throw new Error(
        'Biometrics not enrolled for this account on this device. Please enroll in the Biometrics tab first.'
      );
    }

    const { challenge } = await biometricsApi.requestChallenge(deviceId);

    const signResult = await rnBiometrics.createSignature({
      promptMessage,
      cancelButtonText: 'Cancel',
      payload: challenge,
    });

    if (!signResult.success || !signResult.signature) {
      throw new Error(signResult.error ?? 'Biometric authentication was cancelled');
    }

    return {
      deviceId,
      challenge,
      signature: normalizeSignatureBase64(signResult.signature),
    };
  },

  /**
   * Standalone biometric verification test (Settings -> Test Biometrics).
   * Calls /challenge -> OS prompt -> /verify. Never use this challenge for POST /subscriptions.
   */
  async testBiometricVerification(
    userId?: number
  ): Promise<{ verified: boolean; biometricAssertionToken: string }> {
    const payload = await this.signChallengeForMandate(
      'Verify biometric key with wondr SubSync',
      userId
    );
    return biometricsApi.verify(payload);
  },

  /**
   * Revokes the device key on the backend AND deletes the private key from hardware.
   */
  async disableBiometrics(): Promise<void> {
    const deviceId = await tokenStorage.getOrCreateDeviceId();
    try {
      await biometricsApi.revoke(deviceId);
    } catch (err) {
      if (!(err instanceof ApiError && err.code === 'BIOMETRIC_DEVICE_NOT_FOUND')) {
        throw err;
      }
    }

    if (isNativeBiometricsSupported()) {
      const rnBiometrics = getRnBiometrics();
      await rnBiometrics.deleteKeys();
    }
    await tokenStorage.setBiometricEnrolledUserId(null);
  },

  // --- Flow B: Local Biometric App Unlock (expo-local-authentication) ---

  async checkLocalAuthAvailability(): Promise<LocalAuthAvailability> {
    if (Platform.OS === 'web') {
      return { hasHardware: false, isEnrolled: false, supportedTypes: [] };
    }
    const [hasHardware, isEnrolled, supportedTypes] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);
    return { hasHardware, isEnrolled, supportedTypes };
  },

  async promptLocalAppUnlock(promptMessage = 'Unlock wondr SubSync Lite'): Promise<boolean> {
    const avail = await this.checkLocalAuthAvailability();
    if (!avail.hasHardware || !avail.isEnrolled) {
      return false;
    }

    const res = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: 'Pakai password',
      disableDeviceFallback: false,
    });
    return res.success;
  },
};
