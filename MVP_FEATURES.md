# wondr SubSync Mobile Lite — Minimum Feature Specification (MVP)

This document defines the exact minimum feature set implemented in `mobile-mvp` based on the backend integration guides in [`../core-be/.integrations/mobile/`](../core-be/.integrations/mobile/MOBILE_INTEGRATION_GUIDE.md) and the live routes in `core-be/src/`.

---

## 1. MVP Lite Scope vs. Deferred Features

| Feature Area | MVP Lite (Included) | Deferred (Post-MVP) |
| :--- | :--- | :--- |
| **Customer Registration** | Self-registration (`cifNumber`, `fullName`, `email`, `phoneNumber`, `password`) + auto-login | Email/OTP verification |
| **Authentication & Session** | Email/password login, `GET /auth/me` bootstrap, single-flight refresh token rotation (`TOKEN_EXPIRED`), logout | Multi-session device manager UI |
| **Accounts** | List own accounts (`GET /accounts/me`), active balance summary, status badges, sandbox 0-account notice | Admin/core-banking account provisioning UI (no `POST /accounts` in `core-be`) |
| **Biometric Flow A (Cryptographic)** | Hardware sensor check, RSA-2048 keypair creation & SPKI normalization, device enrollment, challenge-response signing for mandates, standalone verify test, key revocation | Multi-device management list (no `GET /auth/biometrics` endpoint in `core-be`) |
| **Biometric Flow B (Local Unlock)** | Optional Face ID / Fingerprint app-launch lock via `expo-local-authentication` guarding the stored refresh token | Custom PIN fallback UI |
| **Subscriptions & Billers** | Browse/filter `ACTIVE` billers, client regex pre-check, bill inquiry (`POST /billers/:id/inquiry`), mandate registration wizard with biometric signature, list mandates, view detail, Pause / Resume / Terminate | Monthly calendar grid (`GET /subscriptions/calendar`), maintenance biller tab |
| **Transactions & Push** | Recent 10 transactions shown inside Mandate Detail | Dedicated Transaction History / E-Receipt screens, Notification Inbox, Expo Push token registration |

---

## 2. Screen-to-Endpoint Matrix

| Screen / Route | User Action | Backend Endpoint(s) |
| :--- | :--- | :--- |
| `app/index.tsx` | App launch bootstrap | `GET /api/v1/auth/me` (auto-refreshes via `POST /api/v1/auth/refresh` on `401 TOKEN_EXPIRED`) |
| `app/(auth)/login.tsx` | Check API + Sign in | `GET /health` · `POST /api/v1/auth/customer/login` |
| `app/(auth)/register.tsx` | Register new customer & sign in | `POST /api/v1/auth/customer/register` → `POST /api/v1/auth/customer/login` |
| `app/(auth)/unlock.tsx` | Unlock stored session locally | OS `LocalAuthentication.authenticateAsync()` → `GET /api/v1/auth/me` |
| `app/(tabs)/index.tsx` | View funding accounts & balances | `GET /api/v1/accounts/me` |
| `app/(tabs)/subscriptions.tsx` | List & filter mandates | `GET /api/v1/subscriptions?status=...` |
| `app/(tabs)/biometrics.tsx` | Enroll / Test / Revoke device key; toggle local App Unlock | `POST /api/v1/auth/biometrics/enroll` · `POST /api/v1/auth/biometrics/challenge` → `POST /api/v1/auth/biometrics/verify` · `DELETE /api/v1/auth/biometrics/:deviceId` |
| `app/subscriptions/new.tsx` | Pick biller → Inquiry → Pick account & cycle day → Biometric sign & register | `GET /api/v1/billers?status=ACTIVE` · `POST /api/v1/billers/:billerId/inquiry` · `GET /api/v1/accounts/me?status=ACTIVE` · `POST /api/v1/auth/biometrics/challenge` → `POST /api/v1/subscriptions` |
| `app/subscriptions/[id].tsx` | View mandate detail, recent transactions, Pause/Resume/Terminate | `GET /api/v1/subscriptions/:mandateId` · `PATCH /api/v1/subscriptions/:mandateId/status` |
| `app/(tabs)/profile.tsx` | Inspect profile/device & sign out | `GET /health` · `POST /api/v1/auth/logout` |

---

## 3. Biometric Flows in Detail

### Flow A — Cryptographic Biometric Mandate Consent (`react-native-biometrics`)

1. **Enrollment (Explicit via `Biometrics` tab):**
   - App checks hardware via `isSensorAvailable()` and generates an RSA-2048 keypair in Android Keystore / iOS Secure Enclave via `createKeys()`.
   - Client normalizes the key with `normalizePublicKeyToSpkiBase64()` (strips whitespace and prepends the RSA-2048 SPKI ASN.1 header if iOS returns raw PKCS#1).
   - App sends `{ deviceId, publicKey }` to `POST /api/v1/auth/biometrics/enroll`.
   - Revoking in the `Biometrics` tab immediately deletes the local hardware key and deactivates the device key on the server, blocking verification and mandate signing until explicitly re-enrolled.
2. **Mandate Registration (`New Subscription` wizard):**
   - App requests a single-use 120-second challenge via `POST /api/v1/auth/biometrics/challenge`.
   - OS displays the Fingerprint / Face ID prompt via `createSignature({ payload: challenge })`.
   - App sends `{ accountId, billerId, customerRefNumber, billingCycleDay, biometricAuth: { deviceId, challenge, signature } }` directly to `POST /api/v1/subscriptions`.
   - **Critical rule:** Never call `POST /api/v1/auth/biometrics/verify` before `POST /api/v1/subscriptions` with the same challenge — challenges are single-use and `/verify` consumes them (`401 INVALID_BIOMETRIC_CHALLENGE`).
3. **Standalone Verification Test (`Biometrics` tab):**
   - Calls `/challenge` → `createSignature()` → `POST /api/v1/auth/biometrics/verify` to confirm the enrolled keypair works end-to-end.
4. **Revocation (`Biometrics` tab):**
   - Calls `DELETE /api/v1/auth/biometrics/:deviceId` and deletes the local private key (`deleteKeys()`).

### Flow B — Local Biometric App Unlock (`expo-local-authentication`)

- Because `core-be` has no passwordless biometric login endpoint, App Unlock is implemented client-side by gating access to the stored 7-day `refreshToken` in `expo-secure-store` behind `LocalAuthentication.authenticateAsync()`.

---

## 4. Known Backend Constraints & Sandbox Provisioning

1. **No `POST /api/v1/accounts` Endpoint (Account Creation Gap):**
   - `core-be/src/accounts/accounts.route.ts` only provides read-only `GET /api/v1/accounts/me` and `GET /api/v1/accounts/:accountId`.
   - Newly self-registered users start with `0` rows in `ACCOUNTS` and therefore cannot submit `POST /api/v1/subscriptions` until an `ACTIVE` account row exists in Oracle DB.
   - **Ways to test mandates immediately:**
     - **Option 1 (Fastest):** Sign in using seeded customer `dimas.aditya@gmail.com` or `ratna.sari@gmail.com` (`Password123!`).
     - **Option 2 (Provision account for a newly registered user in Oracle):**
       ```sql
       -- Connect to FREEPDB1 as SUBSYNC and replace :USER_ID with the newly registered userId
       INSERT INTO ACCOUNTS (USER_ID, ACCOUNT_NUMBER, ACCOUNT_TYPE, BALANCE, CURRENCY, STATUS)
       VALUES (:USER_ID, '0999888777', 'BNI TAPLUS MUDA', 10000000.00, 'IDR', 'ACTIVE');
       COMMIT;
       ```
2. **In-Memory Biometric Challenges:**
   - Pending challenges expire in **120 seconds** and are stored in backend process memory. Restarting `core-be` clears pending challenges (`401 INVALID_BIOMETRIC_CHALLENGE` — retry taps request a new challenge automatically).
3. **Month-End Cycle Clamping & IDR Precision:**
   - Billing cycle days `29`, `30`, and `31` are clamped to the last day of shorter months on the backend.
   - All monetary strings (`"54990.00"`) are handled using `decimal.js` (`src/utils/money.ts`) rather than JS floating-point arithmetic.
4. **Expo Go Limitation:**
   - `react-native-biometrics` requires native Keystore / Secure Enclave bindings that are not included in Expo Go. The app guards against `NativeModules.ReactNativeBiometrics == null` so auth, accounts, billers, and mandate viewing still run in Expo Go without crashing, while biometric key enrollment and mandate authorization require an **Expo Development Build**.
