import { Pressable, StyleSheet, View } from 'react-native';
import { formatDistance, type NearbyLocation } from '../../../features/content/nearby';
import { palette, space } from '../../../theme';
import { Button } from '../../atoms/Button';
import { Card } from '../../atoms/Card';
import { Icon } from '../../atoms/Icon';
import { Text } from '../../atoms/Text';

export interface LocationItemProps {
  location: NearbyLocation;
  /** Sedang dipilih di peta. */
  selected?: boolean;
  onSelect?: () => void;
  onRoute: () => void;
}

/** Molecule · kartu satu cabang atau ATM: jenis, nama, alamat, jam, jarak (bila posisi diketahui), dan tombol rute. */
export function LocationItem({ location: l, selected, onSelect, onRoute }: LocationItemProps) {
  const isBranch = l.type === 'branch';
  const meta = [isBranch ? 'Cabang' : 'ATM', l.hours].filter(Boolean).join(' · ');
  return (
    // Memilih kartu hanya menggeser peta, yang disembunyikan dari pembaca layar; jadi pembungkusnya juga, dan
    // teks serta tombol rute di dalamnya tetap terbaca satu per satu.
    <Pressable accessible={false} onPress={onSelect}>
      <Card style={selected ? styles.selected : undefined}>
        <View style={styles.row}>
          <View style={[styles.icon, { backgroundColor: isBranch ? palette.teal100 : palette.peach100 }]}>
            <Icon name={isBranch ? 'bank' : 'atm'} size={22} color={isBranch ? palette.teal700 : palette.orange700} />
          </View>
          <View style={styles.body}>
            <View style={styles.titleRow}>
              <Text variant="title" style={styles.title}>
                {l.name}
              </Text>
              {l.distanceM !== undefined ? (
                <Text variant="label" color={palette.teal700}>
                  {formatDistance(l.distanceM)}
                </Text>
              ) : null}
            </View>
            <Text variant="bodySm" color={palette.gray600}>
              {l.address}
            </Text>
            <Text variant="caption" color={palette.gray600}>
              {meta}
            </Text>
            <Button label="Lihat rute" accessibilityLabel={`Lihat rute ke ${l.name}`} icon="route" variant="outline" size="S" fullWidth={false} onPress={onRoute} style={styles.button} />
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  selected: { borderColor: palette.teal700 },
  row: { flexDirection: 'row', gap: space[3] },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: space[1] },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2] },
  title: { flex: 1 },
  button: { marginTop: space[2] },
});
