/**
 * Fasad biometrik untuk layar (keputusan user Fase 1: biometrik disimulasikan di mode mock/web).
 *  - Mode simulasi: tanpa sensor; jeda ~1 dtk; skenario mock `biometricFail` membuat verifikasi gagal.
 *    Layar menampilkan `BiometricPrompt` (animasi) selama menunggu.
 *  - Mode native: unlock memakai expo-local-authentication, tanda tangan mandat memakai kunci
 *    hardware via `biometric.service.ts` (prompt OS tampil sendiri).
 */
import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';
import type { BiometricAuthPayload } from '../api/biometrics.api';
import { ApiError } from '../api/errors';
import { isMock } from '../data/config';
import { MOCK_PIN_SIGNATURE, store } from '../mocks/store';
import { motion } from '../theme/tokens';
import { biometricService, isNativeBiometricsSupported } from './biometric.service';
import { tokenStorage } from './token-storage';

export type BiometricFailure = 'cancelled' | 'failed' | 'unavailable' | 'not_enrolled';

export class BiometricError extends Error {
  constructor(public readonly kind: BiometricFailure, message: string) {
    super(message);
    this.name = 'BiometricError';
  }
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Jenis sensor perangkat. iOS bisa Face ID atau Touch ID (iPhone SE/lama); Android disebut "sidik jari". */
export type BiometricKind = 'face' | 'touch' | 'fingerprint';

const fallbackKind = (): BiometricKind => (Platform.OS === 'android' ? 'fingerprint' : 'face');
let detectedKind: BiometricKind | null = null;

async function detectKind(): Promise<BiometricKind> {
  if (Platform.OS !== 'ios') return fallbackKind();
  const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
  if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) return 'face';
  if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) return 'touch';
  return fallbackKind();
}

function simulatedFails(): boolean {
  return isMock('subscriptions') && store.scenarios.biometricFail;
}

export const biometricGate = {
  /** Unlock aplikasi disimulasikan? */
  unlockSimulated(): boolean {
    return isMock('auth') || Platform.OS === 'web';
  },

  /** Tanda tangan mandat disimulasikan? */
  signingSimulated(): boolean {
    return isMock('subscriptions') || !isNativeBiometricsSupported();
  },

  /**
   * Deteksi jenis sensor sekali saat app mulai (dipanggil root layout sebelum layar pertama tampil),
   * supaya `label()` tetap sinkron. Tidak pernah gagal: bila deteksi error/lama, pakai tebakan per OS.
   */
  async prepare(): Promise<void> {
    if (detectedKind) return;
    try {
      detectedKind = await Promise.race([detectKind(), wait(1500).then(fallbackKind)]);
    } catch {
      detectedKind = fallbackKind();
    }
  },

  kind(): BiometricKind {
    return detectedKind ?? fallbackKind();
  },

  /** Untuk di tengah kalimat: "Face ID", "Touch ID", atau "sidik jari". */
  label(): string {
    const k = this.kind();
    return k === 'face' ? 'Face ID' : k === 'touch' ? 'Touch ID' : 'sidik jari';
  },

  /** Untuk di awal kalimat/judul: "Face ID", "Touch ID", atau "Sidik jari". */
  title(): string {
    const l = this.label();
    return l.charAt(0).toUpperCase() + l.slice(1);
  },

  icon(): 'faceId' | 'fingerprint' {
    return this.kind() === 'face' ? 'faceId' : 'fingerprint';
  },

  async canUnlock(): Promise<boolean> {
    if (this.unlockSimulated()) return true;
    const a = await biometricService.checkLocalAuthAvailability();
    return a.hasHardware && a.isEnrolled;
  },

  /** true bila berhasil; false bila gagal/batal (layar menawarkan "Masuk dengan email"). */
  async unlockApp(): Promise<boolean> {
    if (this.unlockSimulated()) {
      await wait(motion.biometricScan);
      return !simulatedFails();
    }
    return biometricService.promptLocalAppUnlock(`Buka wondr dengan ${this.label()}`);
  },

  /** Kunci perangkat untuk menandatangani mandat sudah terdaftar untuk user ini? */
  async isDeviceEnrolled(userId: number): Promise<boolean> {
    const enrolledUser = await tokenStorage.getBiometricEnrolledUserId();
    if (enrolledUser !== userId) return false;
    return this.signingSimulated() ? true : biometricService.hasLocalKeys();
  },

  async enrollDevice(userId: number): Promise<void> {
    if (this.signingSimulated()) {
      await wait(motion.biometricScan);
      if (simulatedFails()) throw new BiometricError('failed', 'Biometrik tidak dikenali');
      await tokenStorage.setBiometricEnrolledUserId(userId);
      return;
    }
    try {
      await biometricService.enrollDevice(userId);
    } catch (e) {
      throw new BiometricError('unavailable', e instanceof Error ? e.message : 'Biometrik tidak tersedia');
    }
  },

  /** Menandatangani challenge untuk POST /subscriptions (M-07). */
  async signMandate(userId: number): Promise<BiometricAuthPayload> {
    if (this.signingSimulated()) {
      await wait(motion.biometricScan);
      if (simulatedFails()) throw new BiometricError('failed', 'Biometrik tidak dikenali');
      return {
        deviceId: await tokenStorage.getOrCreateDeviceId(),
        challenge: `mock-challenge-${Date.now()}`,
        signature: 'mock-signature',
      };
    }
    if (!(await this.isDeviceEnrolled(userId))) {
      throw new BiometricError('not_enrolled', 'Perangkat belum terdaftar untuk verifikasi biometrik');
    }
    try {
      return await this.signOnce(userId);
    } catch (e) {
      // I-D: kunci lokal ada, tetapi BE tidak mengenalnya (dicabut, atau database BE direset).
      // Daftarkan ulang (BE meng-upsert per deviceId) lalu ulangi sekali.
      if (!(e instanceof ApiError && e.code === 'BIOMETRIC_DEVICE_NOT_FOUND')) throw e;
      await this.enrollDevice(userId);
      return this.signOnce(userId);
    }
  },

  async signOnce(userId: number): Promise<BiometricAuthPayload> {
    try {
      return await biometricService.signChallengeForMandate(`Verifikasi autodebet dengan ${this.label()}`, userId);
    } catch (e) {
      // Gagal jaringan/BE saat meminta challenge bukan "biometrik tidak dikenali": teruskan ke penanganan error umum.
      if (e instanceof ApiError) throw e;
      const msg = e instanceof Error ? e.message : '';
      throw new BiometricError(/cancel/i.test(msg) ? 'cancelled' : 'failed', msg || 'Verifikasi biometrik gagal');
    }
  },

  /** PIN dipakai sebagai pengganti biometrik? Hanya disimulasikan di mode mock (BE-HANDOFF §B1). */
  pinSupported(): boolean {
    return isMock('subscriptions');
  },

  /** Payload "tanda tangan" untuk jalur PIN simulasi. Hanya mode mock. */
  async pinMandatePayload(): Promise<BiometricAuthPayload> {
    await wait(motion.biometricScan / 2);
    return { deviceId: await tokenStorage.getOrCreateDeviceId(), challenge: `mock-pin-${Date.now()}`, signature: MOCK_PIN_SIGNATURE };
  },
};
