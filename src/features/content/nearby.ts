/** Jarak, urutan, dan filter lokasi. Murni: posisi pengguna hanya dipakai di sini, tidak disimpan atau dikirim. */
import type { GeoPosition, HelpLocation, HelpLocationType } from './types';

export type LocationFilter = 'all' | HelpLocationType;

/** `distanceM` hanya ada bila posisi pengguna diketahui. */
export type NearbyLocation = HelpLocation & { distanceM?: number };

/** Lebih jauh dari ini = belum ada data di sekitar pengguna. */
export const NEARBY_LIMIT_M = 50_000;

const EARTH_RADIUS_M = 6_371_000;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Jarak garis lurus (haversine) dalam meter; bukan jarak tempuh. */
export function distanceMeters(a: GeoPosition, b: GeoPosition): number {
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** "850 m", "1,2 km", "12 km". Di bawah 1 km dibulatkan ke 10 m. */
export function formatDistance(m: number): string {
  const tens = Math.round(m / 10) * 10;
  if (tens < 1000) return `${tens} m`;
  const km = m / 1000;
  return km < 9.95 ? `${km.toFixed(1).replace('.', ',')} km` : `${Math.round(km)} km`;
}

/** Saring menurut jenis. Dengan posisi pengguna: urut dari yang terdekat; tanpa posisi: urutan asli (`order`). */
export function nearbyLocations(items: HelpLocation[], filter: LocationFilter, from: GeoPosition | null): NearbyLocation[] {
  const shown = filter === 'all' ? items : items.filter((i) => i.type === filter);
  if (!from) return shown;
  return shown.map((i) => ({ ...i, distanceM: distanceMeters(from, i.position) })).sort((a, b) => a.distanceM - b.distanceM);
}

/** Posisi diketahui, tetapi lokasi terdekat pun di luar `NEARBY_LIMIT_M`. */
export function isOutOfCoverage(items: NearbyLocation[]): boolean {
  const known = items.flatMap((i) => (i.distanceM === undefined ? [] : [i.distanceM]));
  return known.length > 0 && Math.min(...known) > NEARBY_LIMIT_M;
}

/**
 * Tautan ke aplikasi peta di HP, tanpa API key. iOS: petunjuk arah di Apple Maps. Lainnya: skema `geo:`, sehingga
 * terbuka di aplikasi peta pilihan pengguna dengan pin di tujuan.
 */
export function routeHref(l: Pick<HelpLocation, 'name' | 'position'>, os: string): string {
  const at = `${l.position.latitude},${l.position.longitude}`;
  if (os === 'ios') return `https://maps.apple.com/?daddr=${at}`;
  // Tanda kurung menandai label di `geo:`, jadi yang ada di dalam nama ikut dikodekan.
  const label = encodeURIComponent(l.name).replace(/\(/g, '%28').replace(/\)/g, '%29');
  return `geo:${at}?q=${at}(${label})`;
}
