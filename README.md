# wondr SubSync Mobile Lite (MVP)

A lightweight React Native + Expo Router mobile client for **wondr SubSync** (`core-be` `/api/v1`), built with the minimum end-to-end customer flows:

- **Customer Registration & Login** (`POST /auth/customer/register`, `POST /auth/customer/login`, single-flight `POST /auth/refresh`, `POST /auth/logout`)
- **Funding Accounts** (`GET /accounts/me`)
- **Biometric Flow**
  - **Flow A — Hardware-backed Cryptographic Consent** (`react-native-biometrics`: `createKeys()`, `POST /auth/biometrics/enroll`, `POST /auth/biometrics/challenge`, `createSignature()`, `POST /auth/biometrics/verify`, `DELETE /auth/biometrics/:deviceId`)
  - **Flow B — Local Biometric App Unlock** (`expo-local-authentication`)
- **Subscription Mandates** (`GET /billers`, `POST /billers/:id/inquiry`, `POST /subscriptions` with biometric signature, `GET /subscriptions`, `GET /subscriptions/:id`, `PATCH /subscriptions/:id/status`)

---

## Documentation

| Document | Purpose |
| :--- | :--- |
| [`MVP_FEATURES.md`](./MVP_FEATURES.md) | Minimum feature scope, screen-to-endpoint matrix, biometric sequences, and known backend gaps |
| [`BUILD_AND_RUN.md`](./BUILD_AND_RUN.md) | Prerequisites, backend startup, `.env` setup, Dev Client builds (Android/iOS/EAS), QA walkthrough, troubleshooting |

---

## Project Layout

```text
mobile-mvp/
├── app/                         # Expo Router screens
│   ├── _layout.tsx              # Providers + auth/unlock guard
│   ├── index.tsx                # Bootstrap splash
│   ├── (auth)/                  # login, register, unlock
│   ├── (tabs)/                  # Accounts, Subscriptions, Biometrics, Profile
│   └── subscriptions/           # new.tsx (mandate wizard) & [id].tsx (detail/controls)
├── src/
│   ├── api/                     # Axios client (single-flight refresh) & typed endpoint modules
│   ├── components/ui.tsx        # Shared UI primitives & error banners
│   ├── context/AuthContext.tsx  # Session lifecycle & biometric unlock state
│   ├── services/
│   │   ├── token-storage.ts     # SecureStore wrapper + persistent deviceId
│   │   └── biometric.service.ts # Keystore/Secure Enclave signing + local unlock
│   ├── theme/colors.ts
│   └── utils/money.ts           # Decimal.js IDR formatting & comparisons
├── app.config.ts                # Expo config (Face ID plist, Android permissions, cleartext HTTP)
├── eas.json                     # EAS Development / Preview / Production profiles
├── .env.example
├── MVP_FEATURES.md
└── BUILD_AND_RUN.md
```

---

## Quick Start

```bash
# 1. Start core-be backend + Oracle DB (see BUILD_AND_RUN.md)
# 2. Install mobile dependencies
npm install

# 3. Configure backend URL
cp .env.example .env

# 4. Build & run Development Client (required for react-native-biometrics)
npx expo run:android
# or on macOS for iOS:
npx expo run:ios
```

### Seeded Sandbox Credentials (`core-be`)

All seeded identities share password `Password123!`:

| Customer | Email | Accounts & Pre-seeded Mandates |
| :--- | :--- | :--- |
| Dimas Aditya | `dimas.aditya@gmail.com` | `0987654321` (BNI TAPLUS MUDA, Rp 8.500.000) · Spotify, Netflix |
| Ratna Sari | `ratna.sari@gmail.com` | `0123456789` (BNI TAPLUS BISNIS, Rp 18.250.000) · PLN Postpaid |
