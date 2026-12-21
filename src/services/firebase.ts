/**
 * Firebase JS SDK untuk konten jarak jauh (Firestore), terpisah dari push FCM native (`google-services.json`).
 * Hanya dimuat lewat `require` malas di `remote-content.ts`, jadi tidak dieksekusi saat aplikasi mulai dan
 * tidak ikut ke smoke test.
 */
import { getApps, initializeApp } from 'firebase/app';
import { collection, getDocs, getFirestore, initializeFirestore, limit, query, setLogLevel, type Firestore } from 'firebase/firestore';
import type { FirebaseWebConfig } from '../features/content/config';
import type { RemoteContentSource } from './remote-content.service';

/** Nama app terpisah supaya tidak bertabrakan dengan inisialisasi Firebase lain di masa depan. */
const APP_NAME = 'subsync-konten';

let db: Firestore | null = null;

function firestore(config: FirebaseWebConfig): Firestore {
  if (db) return db;
  // Kegagalan konten sudah ditangani pemuat (pakai bawaan + peringatan `[konten]` di mode dev). Level 'error'
  // masih mencatat "Could not reach Cloud Firestore backend" saat offline, yang di build dev muncul sebagai
  // kotak galat LogBox merah di layar Login; jadi log SDK dibungkam.
  setLogLevel('silent');
  const app = getApps().find((a) => a.name === APP_NAME) ?? initializeApp(config, APP_NAME);
  try {
    // React Native tidak selalu cocok dengan transport bawaan; long polling dideteksi otomatis.
    db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
  } catch {
    // Sudah diinisialisasi (mis. setelah Fast Refresh): pakai instans yang ada.
    db = getFirestore(app);
  }
  return db;
}

export function createFirestoreContentSource(config: FirebaseWebConfig): RemoteContentSource {
  return {
    async list(name, max) {
      // `limit` wajib: aturan Firestore menolak `list` tanpa limit atau di atas 20.
      const snap = await getDocs(query(collection(firestore(config), name), limit(max)));
      return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
    },
  };
}
