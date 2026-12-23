import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'wondr SubSync Lite',
  slug: 'wondr-subsync-lite',
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'wondrsubsynclite',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  ios: {
    ...config.ios,
    supportsTablet: true,
    bundleIdentifier: 'id.co.bni.wondr.subsync.lite',
    buildNumber: '1',
    infoPlist: {
      NSFaceIDUsageDescription:
        'wondr SubSync Lite uses Face ID to authorize auto-debit mandates and unlock your session.',
      // Bagikan struk ke WhatsApp (M12-4): skema harus didaftarkan agar iOS mengizinkan membukanya.
      LSApplicationQueriesSchemes: ['whatsapp'],
    },
  },
  android: {
    ...config.android,
    package: 'id.co.bni.wondr.subsync.lite',
    versionCode: 1,
    // I-12: konfigurasi Firebase (FCM) untuk push Android. Dari project Firebase `subsync-22d30`.
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    permissions: ['USE_BIOMETRIC', 'USE_FINGERPRINT'],
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-status-bar',
    'expo-secure-store',
    'expo-local-authentication',
    'expo-sharing',
    // Cabang & ATM terdekat: hanya izin saat aplikasi dipakai, diminta setelah tombol "Gunakan lokasi saya" diketuk.
    [
      'expo-location',
      {
        locationWhenInUsePermission: 'Lokasimu dipakai untuk mengurutkan cabang dan ATM BNI dari yang terdekat. Lokasi tidak disimpan.',
        locationAlwaysAndWhenInUsePermission: false,
        locationAlwaysPermission: false,
        locationFullAccuracyPermission: false,
        motionUsagePermission: false,
      },
    ],
    // I-12: izin POST_NOTIFICATIONS (Android 13+) dan konfigurasi push. FCM butuh google-services.json.
    'expo-notifications',
    [
      'expo-build-properties',
      {
        android: {
          usesCleartextTraffic: true,
        },
      },
    ],
  ],
  extra: {
    apiBaseUrl: (process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://10.0.2.2:3000').trim(),
    eas: {
      projectId: '7229a976-208a-43d8-917f-85be935600c1',
    },
  },
});
