# wondr SubSync Mobile Lite — Build & Run Guide

This guide explains how to run the `core-be` backend locally, build an **Expo Development Build** (required for hardware biometric keypairs), run the app on Android/iOS, and verify every MVP flow.

---

## 1. Prerequisites

- **Node.js** `>= 20` and **npm**
- **Docker** (to run Oracle 23ai Free for `hacktive-be-core`)
- **For Android Development Builds (Windows / macOS / Linux):**
  - **JDK 17** (`java -version`)
  - **Android Studio** with Android SDK Platform & Emulator (with a Fingerprint-capable AVD, e.g., Pixel 7 API 34+)
  - `ANDROID_HOME` environment variable pointing to your Android SDK (on Windows typically `C:\Users\<USER>\AppData\Local\Android\Sdk`)
- **For iOS Development Builds (macOS only):**
  - **Xcode** + CocoaPods (`pod --version`) + iOS Simulator
- **Optional (Cloud Builds):** `eas-cli` (`npm install -g eas-cli`) and an Expo account if building without local Android Studio / Xcode.

---

## 2. Start the Backend Locally

From the `hacktive-be-core` folder (details in its README). Oracle 23ai Free runs in Docker on port `1521` with PDB `FREEPDB1`.

```bash
# 1. Create .env if not already present
cp .env.example .env

# 2. Create the Oracle user, run migrations, and seed sandbox data (idempotent)
npm run db:setup

# 3. Start the API server on http://localhost:3000
npm run dev
```

Verify the backend is healthy before launching the mobile app:

```bash
curl http://localhost:3000/health
# Expected: status = "ok", database = "up"
```

Seeding again does **not** restore data changed by testing. To reset demo data, trigger scheduler/retry jobs without Postman, or set balances for edge cases, see the README sections "Memicu job Admin Ops" and "Reset data demo".

---

## 3. Configure the Mobile App

From the `hacktive-fe-mobile-sample` folder:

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

**Remote content (Firestore):** the login promo carousel, the Help Center (`/help`) and Branches & ATMs (`/branches`) read public, read-only content from Firestore when `EXPO_PUBLIC_FIREBASE_API_KEY`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID` and `EXPO_PUBLIC_FIREBASE_APP_ID` are set (Firebase Console → Project settings → Your apps → Web app). `EXPO_PUBLIC_REMOTE_CONTENT`: `true`/`false`; unset = on in API mode, off in mock mode. Any value missing = built-in default content, no error (branches and ATMs have no built-in content: the screen shows an empty state). The map screen uses the native module `expo-location`, so a dev client built before 22 Dec 2026 must be rebuilt. In development, values in `.env`/`.env.local` override variables typed in the shell. Details: README, section "Konten jarak jauh (Firestore)".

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
   - Shortcut from the host: `adb shell locksettings set-pin <4-digit test PIN>`, then `adb shell am start -a android.settings.FINGERPRINT_ENROLL`, confirm the PIN, accept the Pixel Imprint screen, and run `adb -e emu finger touch 1` until "Fingerprint added". `adb -e emu finger touch 2` simulates an unenrolled finger. Five wrong fingers lock the emulator screen; unlock it with the test PIN.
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

EAS cloud builds do not upload `.env` (it is git-ignored). The three `EXPO_PUBLIC_FIREBASE_*` variables are stored as EAS environment variables at **project** scope for the `preview` and `production` environments, visibility **Sensitive** (not Secret: EAS builds only read Plain text and Sensitive). Without them a build still works but always shows the built-in content. To add or change one, from the repo folder:

```powershell
npx eas-cli@latest env:set --name EXPO_PUBLIC_FIREBASE_PROJECT_ID --scope project --environment preview --environment production --visibility sensitive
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

Demo accounts and their seeded data are listed in the README ("Akun demo"). Step-by-step QA scenarios with expected results live in the capstone `PANDUAN-PENGUJIAN.md`.

1. **Health & Login:** on the email login screen (development build, `USE_MOCK=false`) confirm "Server terhubung", then sign in as `dimas.aditya@gmail.com`.
2. **Biometric onboarding:** on first login the Home screen offers app unlock and device key enrollment ("Daftarkan sekarang"). On the Android emulator, enroll a fingerprint first and use `adb -e emu finger touch 1` at the prompt.
3. **Dashboard:** open SubSync from the Home promo card. Spotify and Netflix appear as active mandates; the Calendar tab shows the month's bills.
4. **Create a mandate:** Catalog → PLN Pascabayar → customer ID `512345678902` → check the bill → pick the Taplus account and billing day → confirm with biometrics → success screen with the mandate number.
5. **Mandate lifecycle:** open a mandate → pause (status "Dijeda", leaves the calendar) → resume → stop ("Dihentikan", only "Daftar Ulang" remains).
6. **Debits and inbox:** `npm run demo:admin -- debits 2026-12-25` debits Spotify; the Inbox shows the success notification, and "Lihat struk" opens the receipt.

---

## 7. Typecheck & Bundle Sanity Commands

```powershell
# TypeScript check
npm run typecheck

# Mock-data smoke test (no BE needed)
npm run smoke:mock

# Which be-spec items the running BE already provides
npm run contract:check

# Resolved Expo config check
npx expo config --type public
```

---

## 8. Troubleshooting

| Issue | Cause / Fix |
| :--- | :--- |
| "Server tidak terjangkau" / "Tidak bisa terhubung ke server" on Android Emulator | Ensure the BE is running on port `3000`, `.env` uses `http://localhost:3000`, and `adb reverse tcp:3000 tcp:3000` is active (`adb reverse --list`). Re-run it after the emulator or adb daemon restarts. On Android 17, `10.0.2.2` fails if "nearby devices" permission was denied. |
| `NETWORK_ERROR` on physical Android phone over HTTP | Verify phone and PC are on the same Wi-Fi, allow port `3000` in Windows Defender Firewall, or run `adb reverse tcp:3000 tcp:3000` with `http://localhost:3000`. |
| `401 INVALID_BIOMETRIC_CHALLENGE` | Challenge expired (>120s) or `core-be` restarted (challenges are in-memory). Tap Authorize again to request a fresh challenge. |
| `409 MANDATE_ALREADY_EXISTS` | An `ACTIVE` or `PAUSED` mandate already exists for `(userId, billerId, customerRefNumber)`. Pick a different biller or customer reference. |
| Newly registered user has 0 accounts | The BE does not expose `POST /api/v1/accounts`. Use seeded `dimas.aditya@gmail.com` or insert a row in Oracle `ACCOUNTS` (see [`MVP_FEATURES.md`](./MVP_FEATURES.md)). |
| Windows PowerShell blocks `npm`/`npx` scripts | Run inside `cmd.exe` or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` in PowerShell. |
