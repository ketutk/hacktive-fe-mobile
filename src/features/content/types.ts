/**
 * Konten jarak jauh (Firestore) untuk promo layar login dan Pusat Bantuan. Murni, tanpa React dan tanpa Firebase.
 * Data nasabah tidak pernah lewat sini: hanya teks publik yang boleh dibaca siapa pun.
 */

/** Aplikasi hanya membaca dokumen dengan `schemaVersion` ini; versi lain diabaikan. */
export const CONTENT_SCHEMA_VERSION = 1;

export type ContentKind = 'loginBanners' | 'helpFaq' | 'helpContacts' | 'helpLocations';

/** Nama koleksi Firestore. Harus sama dengan `firestore.rules`. */
export const CONTENT_COLLECTIONS: Record<ContentKind, string> = {
  loginBanners: 'login_banners',
  helpFaq: 'help_faq',
  helpContacts: 'help_contacts',
  helpLocations: 'help_locations',
};

/**
 * Desain banner login bergambar. Firestore hanya memilih namanya; warna dan gambarnya ada di aplikasi
 * (`src/ui/molecules/auth/promoDesigns.ts`), jadi keduanya tidak bisa tertukar atau diganti dari luar.
 */
export const PROMO_DESIGNS = ['travel', 'kuliner'] as const;
export type PromoDesign = (typeof PROMO_DESIGNS)[number];

export interface LoginBanner {
  id: string;
  title: string;
  subtitle: string;
  /** Kosong = label periode dihitung dari tanggal seperti sebelumnya. */
  periodLabel?: string;
  /** Kosong = desain bawaan (latar lime, tanpa gambar). */
  design?: PromoDesign;
}

export interface FaqEntry {
  id: string;
  question: string;
  answer: string;
}

export type HelpContactType = 'phone' | 'email';

export interface HelpContact {
  id: string;
  label: string;
  type: HelpContactType;
  value: string;
  hours?: string;
}

export type HelpLocationType = 'branch' | 'atm';

export interface GeoPosition {
  latitude: number;
  longitude: number;
}

/** Cabang atau ATM. `position` di Firestore bertipe geopoint. */
export interface HelpLocation {
  id: string;
  name: string;
  type: HelpLocationType;
  address: string;
  position: GeoPosition;
  hours?: string;
}

export interface ContentMap {
  loginBanners: LoginBanner[];
  helpFaq: FaqEntry[];
  helpContacts: HelpContact[];
  helpLocations: HelpLocation[];
}

/** Asal data yang sedang ditampilkan: bawaan aplikasi, atau hasil Firestore yang lolos validasi. */
export type ContentOrigin = 'default' | 'remote';

/** Dokumen mentah dari sumber (SDK atau REST), sudah berupa objek JS biasa. */
export interface RawContentDoc {
  id: string;
  data: Record<string, unknown>;
}
