import type { HelpLocation } from './types';

/**
 * Lokasi CONTOH untuk mode mock (demo offline). Bukan alamat BNI: titiknya tempat umum di Jakarta dan namanya
 * diberi kata "Contoh". Jangan dipakai sebagai konten bawaan mode API.
 */
export const SAMPLE_LOCATIONS: HelpLocation[] = [
  { id: 'contoh-cabang-1', name: 'Contoh Cabang 1', type: 'branch', address: 'Data contoh, sekitar Monas', position: { latitude: -6.1754, longitude: 106.8272 }, hours: 'Senin–Jumat 08.00–15.00' },
  { id: 'contoh-cabang-2', name: 'Contoh Cabang 2', type: 'branch', address: 'Data contoh, sekitar Bundaran HI', position: { latitude: -6.195, longitude: 106.823 }, hours: 'Senin–Jumat 08.00–15.00' },
  { id: 'contoh-atm-1', name: 'Contoh ATM 1', type: 'atm', address: 'Data contoh, sekitar Stasiun Gambir', position: { latitude: -6.1767, longitude: 106.8306 }, hours: '24 jam' },
  { id: 'contoh-atm-2', name: 'Contoh ATM 2', type: 'atm', address: 'Data contoh, sekitar Lapangan Banteng', position: { latitude: -6.1705, longitude: 106.835 }, hours: '24 jam' },
];
