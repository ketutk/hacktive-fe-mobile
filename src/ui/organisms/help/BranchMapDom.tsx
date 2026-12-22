'use dom';

import 'leaflet/dist/leaflet.css';

import L from 'leaflet';
import { useEffect, useRef } from 'react';

export interface MapPin {
  id: string;
  type: 'branch' | 'atm';
  latitude: number;
  longitude: number;
}

export interface BranchMapDomProps {
  pins: MapPin[];
  /** Alamat gambar peta, mis. `https://tile.openstreetmap.org/{z}/{x}/{y}.png`. */
  tileUrl: string;
  dom?: import('expo/dom').DOMProps;
}

const PIN_COLOR: Record<MapPin['type'], string> = { branch: '#006E7A', atm: '#F15A23' };

/** Ikon SVG sendiri: gambar pin bawaan Leaflet memakai path relatif yang tidak ikut ter-bundle. */
function pinIcon(type: MapPin['type']): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<svg width="30" height="38" viewBox="0 0 30 38" xmlns="http://www.w3.org/2000/svg"><path d="M15 1C7.3 1 1 7.2 1 14.9 1 25.2 15 37 15 37s14-11.8 14-22.1C29 7.2 22.7 1 15 1z" fill="${PIN_COLOR[type]}" stroke="#fff" stroke-width="2"/><circle cx="15" cy="15" r="5" fill="#fff"/></svg>`,
    iconSize: [30, 38],
    iconAnchor: [15, 37],
  });
}

/**
 * Peta Leaflet (DOM component Expo, berjalan di dalam WebView). Hanya menerima koordinat dan jenis lokasi:
 * teks dari Firestore tidak dikirim ke sini, jadi tidak pernah dirender sebagai HTML.
 */
export default function BranchMapDom({ pins, tileUrl }: BranchMapDomProps) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!host.current) return;
    const map = L.map(host.current, { zoomControl: false });
    // Atribusi wajib menurut aturan OpenStreetMap; sengaja teks polos, bukan tautan (tautan akan mengganti halaman WebView).
    map.attributionControl.setPrefix(false);
    L.tileLayer(tileUrl, { maxZoom: 19, attribution: '© OpenStreetMap contributors' }).addTo(map);
    const points = pins.map((p) => L.latLng(p.latitude, p.longitude));
    pins.forEach((p, i) => L.marker(points[i], { icon: pinIcon(p.type), keyboard: false }).addTo(map));
    if (points.length > 0) map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 15 });
    else map.setView([-2.5, 118], 4);
    return () => {
      map.remove();
    };
  }, [pins, tileUrl]);

  return <div ref={host} style={{ position: 'fixed', inset: 0 }} />;
}
