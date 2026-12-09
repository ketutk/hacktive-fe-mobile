# wondr SubSync Mobile Lite — Build & Run Guide

This guide explains how to run the `core-be` backend locally, build an **Expo Development Build** (required for hardware biometric keypairs), run the app on Android/iOS, and verify every MVP flow.

---

## 1. Prerequisites

- **Node.js** `>= 20` and **npm**
- **Docker** (to run Oracle 23ai Free for `core-be`)
- **For Android Development Builds (Windows / macOS / Linux):**
  - **JDK 17** (`java -version`)
  - **Android Studio** with Android SDK Platform & Emulator (with a Fingerprint-capable AVD, e.g., Pixel 7 API 34+)
  - `ANDROID_HOME` environment variable pointing to your Android SDK (on Windows typically `C:\Users\<USER>\AppData\Local\Android\Sdk`)
- **For iOS Development Builds (macOS only):**
  - **Xcode** + CocoaPods (`pod --version`) + iOS Simulator
- **Optional (Cloud Builds):** `eas-cli` (`npm install -g eas-cli`) and an Expo account if building without local Android Studio / Xcode.

---

## 2. Start the `core-be` Backend Locally

From `c:\hacktiv8\alp\sc\core-be`:

```powershell
# 1. Create .env if not already present
Copy-Item .env.example .env

# 2. Start Oracle 23ai Free database
docker compose up -d oracle-db

# 3. Apply database schema migrations and seed sandbox data
npm run migration:run
npm run db:seed

# 4. Start the API server on http://localhost:3000
npm run dev
```

Verify the backend is healthy before launching the mobile app:

```powershell
Invoke-RestMethod http://localhost:3000/health
# Expected: status = "ok", database = "up"
```

---

## 3. Configure `mobile-mvp`

From `c:\hacktiv8\alp\sc\mobile-mvp`:

### 3.1 Install Dependencies

```powershell
npm install
```

### 3.2 Configure `.env`

Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_BASE_URL` for your target runtime:

| Target | `EXPO_PUBLIC_API_BASE_URL` | Notes |
| :--- | :--- | :--- |
| **Android Emulator** | `http://localhost:3000` | Default in `.env.example`. Run `adb reverse tcp:3000 tcp:3000` (and `tcp:8081 tcp:8081` for Metro). `http://10.0.2.2:3000` also works on older images, but Android 17 (API 37) blocks it when the app's "nearby devices" (`ACCESS_LOCAL_NETWORK`) permission is denied |
| **iOS Simulator** | `http://localhost:3000` | Uses host loopback directly |
| **Physical Android (USB)** | `http://localhost:3000` | Run `adb reverse tcp:3000 tcp:3000` while device is plugged in |
| **Physical Phone (Wi-Fi LAN)** | `http://<HOST_LAN_IP>:3000` | Ensure Windows Firewall allows inbound TCP `3000`; `usesCleartextTraffic: true` is already enabled in `app.config.ts` |
| **Web Preview** | `http://localhost:3000` | Add the web origin (e.g. `http://localhost:8081`) to `ALLOWED_ORIGINS` in `core-be/.env` |

> **Important:** Expo inlines `EXPO_PUBLIC_*` at bundle time. Whenever you edit `.env`, restart Metro with cache cleared: `npx expo start -c`.

**Data source (`EXPO_PUBLIC_USE_MOCK`):** `true` = all modules use local mock data (offline demo, dev menu on); `false` = all modules call `core-be`; unset = mock in development builds, `core-be` in release builds (so a release build never silently ships fake data). `EXPO_PUBLIC_MOCK_MODULES=a,b` keeps selected modules on mock while `USE_MOCK=false` (names: `auth, accounts, billers, subscriptions, notifications, transactions`; unknown names are ignored with a warning). Listing `auth` turns every module to mock, because API modules need a real BE login. The data modules reference each other by ID (mandate ↔ account ↔ transaction ↔ notification), so mixing mock and API is only for isolating one screen while debugging, not for demos. EAS profiles: `preview`/`production` force `false`, `demo` forces `true` (offline demo APK).

**Checking the connection:** in a development build with `USE_MOCK=false`, the email login screen (M-01b) shows the `GET /health` result for the configured base URL ("Server terhubung" / "Server tidak terjangkau"). From the host you can also run `npm run contract:check` to see which Phase 2 BE items are available.

---

## 4. Build & Run (Expo Development Build — Required for Biometrics)

Because `react-native-biometrics` uses native Android Keystore and iOS Secure Enclave APIs, **you must run a Development Build** (`expo run:android`, `expo run:ios`, or `eas build --profile development`) to test biometric enrollment and mandate signing.

### 4.1 Android (Local Build on Windows / macOS / Linux)

1. Set `ANDROID_HOME` in your PowerShell session if not already set globally:
   ```powershell
   $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
   $env:Path += ";$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\emulator"
   ```
2. Start an Android Emulator (or connect a USB Android device with USB Debugging enabled) and verify `adb devices` lists it.
3. Enroll a fingerprint inside the Android Emulator before testing biometrics:
   - Open Android **Settings → Security → Fingerprint** (or Pixel Imprint), set a screen PIN, and when prompted to touch the sensor:
   - Click the emulator sidebar **`...` (Extended Controls) → Fingerprint → Touch the Sensor** (or run `adb -e emu finger touch 1` in another terminal).
4. Build and launch the Development Client:
   ```powershell
   npx expo prebuild --platform android
   npx expo run:android
   ```
5. On subsequent runs (when native dependencies haven't changed), just start Metro:
   ```powershell
   npm run start:dev-client
   ```

### 4.2 iOS (macOS Only)

1. Prebuild and run on iOS Simulator:
   ```bash
   npx expo prebuild --platform ios
   npx expo run:ios
   ```
2. Enable Face ID in iOS Simulator:
   - Menu bar: **Features → Face ID → Enrolled**
   - When the biometric prompt appears, trigger **Features → Face ID → Matching Face**.

### 4.3 Cloud EAS Development Build (No Local Android Studio / Xcode Needed)

```powershell
npx eas-cli login
npx eas-cli build --profile development --platform android
# Install the generated APK onto your phone or emulator, then run:
npm run start:dev-client
```

---

## 5. Running in Expo Go (Partial Mode Only)

If you want to quickly preview UI, registration, login, accounts, and biller browsing without compiling native code:

```powershell
npm start
```

Scan the QR code in Expo Go. Note that in Expo Go:
- Login, Register, Accounts, Subscriptions List, Mandate Detail, and Biller Inquiry work normally.
- **Biometric hardware key enrollment & mandate signing are disabled** with an informational banner (`Native ReactNativeBiometrics module is not bundled`).

---

## 6. End-to-End Verification Walkthrough

1. **Health & Login:**
   - Open the app on Login. Verify the badge shows `API Online`.
   - Tap **Create Customer Account**, register a fresh customer (e.g. `budi.santoso@gmail.com`), and confirm auto-login succeeds and lands on **Accounts** showing the `No BNI Accounts Found` sandbox explanation.
2. **Switch to Seeded Funded Customer:**
   - Go to **Profile → Sign Out**, then tap **Fill Dimas Aditya** (`dimas.aditya@gmail.com` / `Password123!`) and **Sign In**.
   - **Accounts** displays `BNI TAPLUS MUDA (0987654321)` with `Rp 8.500.000`.
3. **Biometric Enrollment & Verification (Dev Build):**
   - Open the **Biometrics** tab.
   - Tap **Enroll Device Biometrics** → confirm success banner with `biometricId`.
   - Tap **Test Biometric Challenge & Verify** → touch fingerprint / Face ID (`adb -e emu finger touch 1` on emulator) → confirm assertion token succeeds.
4. **Create Subscription Mandate with Biometrics:**
   - Go to **Subscriptions → + New Subscription Mandate**.
   - Select **PLN Postpaid** (or **Spotify Premium** / **Netflix Standard**).
   - Enter customer ref (`512345678901` for PLN, or an unused email for Spotify/Netflix) and tap **Verify & Check Bill**.
   - Select funding account `0987654321`, set billing day (e.g. `20`), and tap **Authorize ... with Biometrics**.
   - Complete the OS biometric prompt → confirm redirection to **Mandate Detail** with `ACTIVE` and `Biometric Verified` badges.
5. **Mandate Lifecycle Controls:**
   - Tap **Pause Mandate** → status updates to `PAUSED`.
   - Tap **Resume Mandate** → status updates back to `ACTIVE`.
   - Tap **Terminate Mandate** → confirm alert → status becomes `TERMINATED` and **Subscribe Again** appears.
6. **Optional App Unlock (Flow B):**
   - Enable **Local Biometric App Unlock** in the **Biometrics** tab, reload the app, and confirm the OS unlock screen guards session restoration.

---

## 7. Typecheck & Bundle Sanity Commands

```powershell
# TypeScript check
npm run typecheck

# Resolved Expo config check
npx expo config --type public
```

---

## 8. Troubleshooting

| Issue | Cause / Fix |
| :--- | :--- |
| `API Unreachable` / "Tidak bisa terhubung ke server" on Android Emulator | Ensure `core-be` is running on port `3000`, `.env` uses `http://localhost:3000`, and `adb reverse tcp:3000 tcp:3000` is active (`adb reverse --list`). Re-run it after the emulator or adb daemon restarts. On Android 17, `10.0.2.2` fails if "nearby devices" permission was denied. |
| `NETWORK_ERROR` on physical Android phone over HTTP | Verify phone and PC are on the same Wi-Fi, allow port `3000` in Windows Defender Firewall, or run `adb reverse tcp:3000 tcp:3000` with `http://localhost:3000`. |
| `401 INVALID_BIOMETRIC_CHALLENGE` | Challenge expired (>120s) or `core-be` restarted (challenges are in-memory). Tap Authorize again to request a fresh challenge. |
| `409 MANDATE_ALREADY_EXISTS` | An `ACTIVE` or `PAUSED` mandate already exists for `(userId, billerId, customerRefNumber)`. Pick a different biller or customer reference. |
| Newly registered user has 0 accounts | `core-be` does not expose `POST /api/v1/accounts`. Use seeded `dimas.aditya@gmail.com` or insert a row in Oracle `ACCOUNTS` (see [`MVP_FEATURES.md`](./MVP_FEATURES.md)). |
| Windows PowerShell blocks `npm`/`npx` scripts | Run inside `cmd.exe` or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` in PowerShell. |
