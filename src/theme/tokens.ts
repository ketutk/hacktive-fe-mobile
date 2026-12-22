/**
 * Design tokens — sumber: docs/03-Design-System.md (§1–§3, §7).
 * Jangan menulis hex/ukuran langsung di layar; pakai token dari file ini.
 */
import type { TextStyle, ViewStyle } from 'react-native';

export const palette = {
  // Brand
  brandOrange: '#FF8701',
  brandTeal: '#3FD8D4',
  brandInk: '#0E0E0E',
  // Teal
  teal100: '#CBEFEC',
  teal200: '#B5E6E1',
  teal300: '#8CD9D2',
  teal500: '#71DBD3',
  teal700: '#146A63',
  // Lime
  lime100: '#ECF889',
  lime200: '#E2F08A',
  lime300: '#D1E055',
  lime400: '#DDEF59',
  // Orange
  orange300: '#F2AB75',
  orange400: '#FF8737',
  orange500: '#EF8D4A',
  orange700: '#B5560F',
  peach100: '#FDF1E9',
  peach200: '#FFF1E3',
  // Banner promo login (latar, chip tanggal, dan langit gambar; diambil dari piksel layar login wondr 1.6.3)
  promoPeach: '#FFDBC3',
  promoPeachChip: '#FFA76B',
  promoLavender: '#DACFF2',
  promoLavenderChip: '#BBA7E7',
  promoSky: '#0A7888',
  // Accent
  yellow400: '#FFC634',
  blue300: '#9EB4F9',
  purple300: '#B9A3E3',
  pink300: '#FDA9FE',
  // Neutral
  white: '#FFFFFF',
  gray25: '#F9F9F9',
  gray50: '#F0F0F0',
  gray200: '#E4E4E4',
  gray300: '#C6C6C6',
  gray500: '#9E9E9E',
  gray600: '#767676',
  gray800: '#343434',
  gray900: '#0E0E0E',
  // Semantic
  success: '#1FA463',
  successBg: '#E6F6EE',
  successSoft: '#C9ECDA',
  warning: '#E08A00',
  warningBg: '#FFF4DE',
  danger: '#E5484D',
  dangerStrong: '#C4302B',
  dangerBg: '#FDECEC',
  dangerSoft: '#F9D4D5',
  info: '#3E63DD',
  infoBg: '#EAF0FF',
} as const;

/**
 * Warna transparan: scrim/overlay gelap (dasar gray900) dan lapisan putih di atas gradien.
 * Angka di nama = persentase opasitas.
 */
export const alpha = {
  ink25: 'rgba(14,14,14,0.25)',
  ink40: 'rgba(14,14,14,0.4)',
  ink80: 'rgba(14,14,14,0.8)',
  ink86: 'rgba(14,14,14,0.86)',
  white15: 'rgba(255,255,255,0.15)',
  white45: 'rgba(255,255,255,0.45)',
  white65: 'rgba(255,255,255,0.65)',
  white70: 'rgba(255,255,255,0.7)',
  white90: 'rgba(255,255,255,0.9)',
  /** Kartu notifikasi push (gaya banner sistem). */
  surfaceDark92: 'rgba(30,30,30,0.92)',
} as const;

/** Warna kategori tagihan (kalender & tile biller). Lihat Design System §1.5. */
export type CategoryKey = 'STREAMING' | 'SAAS' | 'UTILITIES' | 'TELCO' | 'LIFESTYLE' | 'DUES';

export const categoryColors: Record<CategoryKey, string> = {
  STREAMING: '#FF8737',
  SAAS: '#9EB4F9',
  UTILITIES: '#71DBD3',
  TELCO: '#FFC634',
  LIFESTYLE: '#B9A3E3',
  DUES: '#FDA9FE',
};

export const categoryLabels: Record<CategoryKey, string> = {
  STREAMING: 'Streaming',
  SAAS: 'SaaS',
  UTILITIES: 'Utilitas',
  TELCO: 'Telco & Internet',
  LIFESTYLE: 'Lifestyle',
  DUES: 'Iuran & Asuransi',
};

/** Warna latar/teks status chip (Design System §4.7). */
export type StatusTone = 'success' | 'neutral' | 'warning' | 'inactive' | 'danger' | 'info';

export const statusTones: Record<StatusTone, { bg: string; fg: string }> = {
  success: { bg: '#E6F6EE', fg: '#137A47' },
  neutral: { bg: '#F0F0F0', fg: '#555555' },
  warning: { bg: '#FFF4DE', fg: '#8A5300' },
  inactive: { bg: '#F1ECFB', fg: '#5B3FA0' },
  danger: { bg: '#FDECEC', fg: '#B42318' },
  info: { bg: '#EAF0FF', fg: '#2F4CB3' },
};

export const gradients = {
  /** Kartu rekening & ringkasan SubSync. */
  account: { colors: ['#EF8D4A', '#F2AB75'] as const, start: { x: 0, y: 0 }, end: { x: 1, y: 1 } },
} as const;

export const space = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
} as const;

/** Padding horizontal layar mobile. */
export const SCREEN_PADDING = 20;

export const radius = {
  sm: 8,
  md: 12,
  input: 14,
  tile: 18,
  tileLg: 32,
  card: 20,
  alert: 16,
  dialog: 24,
  sheet: 28,
  pill: 9999,
} as const;

/** Bayangan (iOS shadow* + Android elevation). */
export const shadow: Record<'xs' | 'card' | 'sheet' | 'fab', ViewStyle> = {
  xs: {
    shadowColor: '#0E0E0E',
    shadowOpacity: 0.06,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  card: {
    shadowColor: '#0E0E0E',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  sheet: {
    shadowColor: '#0E0E0E',
    shadowOpacity: 0.12,
    shadowRadius: 32,
    shadowOffset: { width: 0, height: -8 },
    elevation: 12,
  },
  fab: {
    shadowColor: '#0E0E0E',
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
};

/** Font family per bobot (React Native tidak memakai fontWeight untuk font kustom). */
export const fontFamily = {
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

/** Angka tabular untuk nominal & tabel. */
const tabular: Pick<TextStyle, 'fontVariant'> = { fontVariant: ['tabular-nums'] };

/** Skala tipografi mobile (Design System §2.1). */
export const typography = {
  display: { fontFamily: fontFamily.extrabold, fontSize: 32, lineHeight: 38, ...tabular },
  h1: { fontFamily: fontFamily.extrabold, fontSize: 28, lineHeight: 34 },
  h2: { fontFamily: fontFamily.bold, fontSize: 22, lineHeight: 28 },
  h3: { fontFamily: fontFamily.bold, fontSize: 18, lineHeight: 24 },
  title: { fontFamily: fontFamily.bold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: fontFamily.medium, fontSize: 15, lineHeight: 22 },
  bodySm: { fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fontFamily.semibold, fontSize: 13, lineHeight: 16 },
  caption: { fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 16 },
  overline: {
    fontFamily: fontFamily.bold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.44,
    textTransform: 'uppercase',
  },
} as const satisfies Record<string, TextStyle>;

export type TypographyKey = keyof typeof typography;

/** Durasi motion (ms) — Design System §6. */
export const motion = {
  tap: 120,
  tab: 200,
  sheet: 280,
  biometricScan: 1000,
  success: 400,
  skeleton: 1200,
} as const;

/** Ukuran komponen yang dipakai berulang. */
export const sizes = {
  buttonL: 56,
  buttonM: 44,
  buttonS: 32,
  input: 52,
  chip: 36,
  appBar: 56,
  tabBar: 64,
  minTap: 44,
} as const;
