import { useMemo } from 'react';
import { Linking, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { GeoPosition, HelpLocation } from '../../../features/content/types';
import { palette, radius, SCREEN_PADDING, space } from '../../../theme';
import BranchMapDom from './BranchMapDom';

// Ditulis langsung supaya Expo menanam nilainya saat bundling.
const TILE_URL = process.env.EXPO_PUBLIC_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';

export interface BranchMapProps {
  locations: HelpLocation[];
  selectedId: string | null;
  /** Bertambah tiap pemilihan, termasuk lokasi yang sama: peta kembali ke pinnya. */
  selectCount: number;
  /** Titik posisi pengguna, atau `null` bila belum diketahui. */
  userPosition: GeoPosition | null;
  /** Ikutkan posisi pengguna dalam tampilan awal; `false` bila ia jauh dari semua lokasi. */
  fitUser: boolean;
  onSelect: (id: string) => void;
}

/**
 * Organism · peta cabang dan ATM. Pelengkap `LocationList`: semua informasi dan aksi ada di daftar, jadi peta
 * disembunyikan dari pembaca layar dan layar tetap berfungsi bila gambarnya gagal dimuat.
 */
export function BranchMap({ locations, selectedId, selectCount, userPosition, fitUser, onSelect }: BranchMapProps) {
  const { height } = useWindowDimensions();
  const pins = useMemo(
    () => locations.map((l) => ({ id: l.id, ...l.position, color: l.type === 'branch' ? palette.teal700 : palette.orange700 })),
    [locations],
  );
  return (
    <View style={[styles.frame, { height: Math.round(Math.min(280, height * 0.32)) }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <BranchMapDom
        pins={pins}
        selectedId={selectedId}
        selectCount={selectCount}
        user={userPosition ? { ...userPosition, color: palette.info } : null}
        fitUser={fitUser}
        tileUrl={TILE_URL}
        onSelect={async (id) => onSelect(id)}
        onAttribution={async () => {
          await Linking.openURL(OSM_COPYRIGHT_URL).catch(() => {});
        }}
        dom={{ style: styles.web, scrollEnabled: false, contentInsetAdjustmentBehavior: 'never' }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { marginHorizontal: SCREEN_PADDING, marginTop: space[4], borderRadius: radius.card, overflow: 'hidden', backgroundColor: palette.gray50 },
  web: { flex: 1 },
});
