// Dimuat lewat `setupFiles`: test selalu memakai mode mock, apa pun isi `.env` di laptop pengembang.
process.env.EXPO_PUBLIC_USE_MOCK = 'true';
delete process.env.EXPO_PUBLIC_MOCK_MODULES;
delete process.env.EXPO_PUBLIC_FIREBASE_API_KEY;
delete process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID;
delete process.env.EXPO_PUBLIC_FIREBASE_APP_ID;
delete process.env.EXPO_PUBLIC_REMOTE_CONTENT;
