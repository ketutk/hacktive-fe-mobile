import { NotificationSettings } from './(tabs)/settings';

/**
 * M-10 yang dibuka dari alur lain (aktivasi, detail langganan), di luar tab: panah dan tombol Back HP kembali
 * ke layar asal dengan isiannya. `push('/subsync/settings')` membuat `(tabs)` baru yang riwayatnya berisi
 * Ringkasan, jadi Back dari sana tidak pernah langsung ke layar asal.
 */
export default function NotificationSettingsScreen() {
  return <NotificationSettings back />;
}
