/**
 * Konten jarak jauh (Firestore) untuk promo layar login dan Pusat Bantuan. Murni, tanpa React dan tanpa Firebase.
 * Data nasabah tidak pernah lewat sini: hanya teks publik yang boleh dibaca siapa pun.
 */

/** Aplikasi hanya membaca dokumen dengan `schemaVersion` ini; versi lain diabaikan. */
export const CONTENT_SCHEMA_VERSION = 1;

export type ContentKind = 'loginBanners' | 'helpFaq' | 'helpContacts';

/** Nama koleksi Firestore. Harus sama dengan `firestore.rules`. */
export const CONTENT_COLLECTIONS: Record<ContentKind, string> = {
  loginBanners: 'login_banners',
  helpFaq: 'help_faq',
  helpContacts: 'help_contacts',
};

export interface LoginBanner {
  id: string;
  title: string;
  subtitle: string;
  /** Kosong = label periode dihitung dari tanggal seperti sebelumnya. */
  periodLabel?: string;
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

export interface ContentMap {
  loginBanners: LoginBanner[];
  helpFaq: FaqEntry[];
  helpContacts: HelpContact[];
}

/** Asal data yang sedang ditampilkan: bawaan aplikasi, atau hasil Firestore yang lolos validasi. */
export type ContentOrigin = 'default' | 'remote';

/** Dokumen mentah dari sumber (SDK atau REST), sudah berupa objek JS biasa. */
export interface RawContentDoc {
  id: string;
  data: Record<string, unknown>;
}
