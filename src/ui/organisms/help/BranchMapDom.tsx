'use dom';

import 'leaflet/dist/leaflet.css';

import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';

import { palette } from '../../../theme/tokens';

export interface MapPin {
  id: string;
  latitude: number;
  longitude: number;
  /** Warna pin (hex dari token tema). File ini mengimpor `theme/tokens` langsung, bukan barrel tema, supaya bundle peta tetap kecil. */
  color: string;
}

export interface BranchMapDomProps {
  pins: MapPin[];
  selectedId: string | null;
  selectCount: number;
  user: { latitude: number; longitude: number; color: string } | null;
  fitUser: boolean;
  /** Alamat gambar peta, mis. `https://tile.openstreetmap.org/{z}/{x}/{y}.png`. */
  tileUrl: string;
  onSelect: (id: string) => Promise<void>;
  onAttribution: () => Promise<void>;
  dom?: import('expo/dom').DOMProps;
}

const SELECT_ZOOM = 15;
/** Dengan posisi pengguna, peta memperlihatkan pengguna dan beberapa pin terdekat (pin sudah urut jarak). */
const NEAREST_SHOWN = 3;
const USER_PANE = 'user';

/** Ikon SVG sendiri: gambar pin bawaan Leaflet memakai path relatif yang tidak ikut ter-bundle. */
function pinIcon(color: string, selected: boolean): L.DivIcon {
  const w = selected ? 40 : 30;
  const h = Math.round((w * 38) / 30);
  const svg = document.createElement('div');
  svg.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 30 38" xmlns="http://www.w3.org/2000/svg"><path d="M15 1C7.3 1 1 7.2 1 14.9 1 25.2 15 37 15 37s14-11.8 14-22.1C29 7.2 22.7 1 15 1z" stroke="${palette.white}" stroke-width="2"/><circle cx="15" cy="15" r="5" fill="${palette.white}"/></svg>`;
  svg.querySelector('path')?.setAttribute('fill', color);
  return L.divIcon({ className: '', html: svg, iconSize: [w, h], iconAnchor: [w / 2, h - 1] });
}

/**
 * Peta Leaflet (DOM component Expo, berjalan di dalam WebView). Hanya menerima koordinat, id, dan warna:
 * teks dari Firestore tidak dikirim ke sini, jadi tidak pernah dirender sebagai HTML.
 */
export default function BranchMapDom({ pins, selectedId, selectCount, user, fitUser, tileUrl, onSelect, onAttribution }: BranchMapDomProps) {
  const host = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<L.Map | null>(null);
  const markers = useRef(new Map<string, { marker: L.Marker; color: string }>());
  const [tilesFailed, setTilesFailed] = useState(false);
  const tiles = useRef<L.TileLayer | null>(null);
  /** Leaflet tidak mencoba lagi gambar yang gagal, jadi seluruh lapisannya digambar ulang. */
  const reloadTiles = () => {
    setTilesFailed(false);
    tiles.current?.redraw();
  };

  // Aksi native berganti identitas tiap render; simpan yang terbaru supaya peta tidak dibuat ulang.
  const actions = useRef({ onSelect, onAttribution });
  actions.current = { onSelect, onAttribution };

  useEffect(() => {
    if (!host.current) return;
    const m = L.map(host.current, { zoomControl: false }).setView([-2.5, 118], 4);
    L.control.zoom({ position: 'topright', zoomInTitle: 'Perbesar', zoomOutTitle: 'Perkecil' }).addTo(m);
    m.attributionControl.setPrefix(false);
    // Titik posisi pengguna di atas pin (pane pin = 600), supaya tidak tertutup saat berdekatan.
    const userPane = m.createPane(USER_PANE);
    userPane.style.zIndex = '620';
    userPane.style.pointerEvents = 'none';
    let loaded = false;
    tiles.current = L.tileLayer(tileUrl, { maxZoom: 19, attribution: '<a href="#" data-osm>© OpenStreetMap contributors</a>' })
      .on('tileload', () => {
        loaded = true;
        setTilesFailed(false);
      })
      .on('tileerror', () => {
        if (!loaded) setTilesFailed(true);
      })
      .addTo(m);
    // Tautan atribusi dibuka di browser HP; kalau diikuti di sini, halaman peta di WebView tergantikan.
    const el = host.current;
    const onClick = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('[data-osm]')) return;
      e.preventDefault();
      void actions.current.onAttribution();
    };
    el.addEventListener('click', onClick);
    window.addEventListener('online', reloadTiles);
    setMap(m);
    return () => {
      el.removeEventListener('click', onClick);
      window.removeEventListener('online', reloadTiles);
      tiles.current = null;
      markers.current.clear();
      m.remove();
      setMap(null);
    };
  }, [tileUrl]);

  // Props datang sebagai JSON baru di tiap render native, jadi isinya yang dibandingkan, bukan referensinya.
  const pinsKey = JSON.stringify(pins);
  const userKey = JSON.stringify(user);
  useEffect(() => {
    if (!map) return;
    const list = JSON.parse(pinsKey) as MapPin[];
    markers.current.forEach(({ marker }) => marker.remove());
    markers.current.clear();
    for (const p of list) {
      const marker = L.marker([p.latitude, p.longitude], { icon: pinIcon(p.color, false), keyboard: false })
        .on('click', () => void actions.current.onSelect(p.id))
        .addTo(map);
      markers.current.set(p.id, { marker, color: p.color });
    }
    const me = JSON.parse(userKey) as BranchMapDomProps['user'];
    const dot = me
      ? L.circleMarker([me.latitude, me.longitude], { pane: USER_PANE, radius: 8, color: palette.white, weight: 3, fillColor: me.color, fillOpacity: 1, interactive: false }).addTo(map)
      : null;
    const shown: L.LatLngTuple[] = (me && fitUser ? list.slice(0, NEAREST_SHOWN) : list).map((p) => [p.latitude, p.longitude]);
    if (me && fitUser) shown.push([me.latitude, me.longitude]);
    if (shown.length > 0) map.fitBounds(L.latLngBounds(shown), { padding: [36, 44], maxZoom: SELECT_ZOOM, animate: false });
    return () => {
      dot?.remove();
    };
  }, [map, pinsKey, userKey, fitUser]);

  useEffect(() => {
    if (!map) return;
    markers.current.forEach(({ marker, color }, id) => {
      const selected = id === selectedId;
      marker.setIcon(pinIcon(color, selected));
      marker.setZIndexOffset(selected ? 1000 : 0);
      if (!selected) return;
      // Leaflet mengabaikan `setView` selama animasi zoom berjalan, jadi pindah zoom dilakukan tanpa animasi;
      // bila zoom tetap, geserannya masih halus.
      const zoom = Math.max(map.getZoom(), SELECT_ZOOM);
      map.setView(marker.getLatLng(), zoom, { animate: zoom === map.getZoom() });
    });
  }, [map, pinsKey, userKey, fitUser, selectedId, selectCount]);

  return (
    <>
      <div ref={host} style={{ position: 'fixed', inset: 0 }} />
      {tilesFailed ? (
        <div
          style={{ position: 'fixed', left: 12, bottom: 32, right: 12, zIndex: 1000, padding: 10, borderRadius: 12, background: palette.white, font: '14px sans-serif', textAlign: 'center' }}
        >
          Gambar peta tidak bisa dimuat. Gunakan daftar di bawah.
          <button type="button" onClick={reloadTiles} style={{ display: 'block', margin: '4px auto 0', padding: '8px 16px', border: 0, background: 'none', font: 'bold 14px sans-serif', textDecoration: 'underline' }}>
            Coba lagi
          </button>
        </div>
      ) : null}
    </>
  );
}
