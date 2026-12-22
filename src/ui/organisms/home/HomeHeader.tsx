import { Pressable, StyleSheet, View } from 'react-native';
import { SCREEN_PADDING, palette } from '../../../theme';
import { firstName, initials } from '../../../utils/format';
import { Button } from '../../atoms/Button';
import { IconButton } from '../../atoms/IconButton';
import { WondrLogo } from '../../atoms/WondrLogo';
import { HeaderIconButton } from '../../molecules/HeaderIconButton';
import { SegmentedTabs } from '../../molecules/SegmentedTabs';
import { Text } from '../../atoms/Text';

export type HomeTab = 'insights' | 'transaksi' | 'growth';

export interface HomeHeaderProps {
  /** Nama lengkap pengguna; sapaan memakai nama depan, avatar memakai inisial. */
  name: string;
  /** Ada notifikasi belum dibaca → titik di ikon lonceng. */
  unread: boolean;
  tab: HomeTab;
  onTabChange: (tab: HomeTab) => void;
  onLogout: () => void;
  onNotifications: () => void;
  onReceipts: () => void;
  /** Buka Pusat Bantuan (FAQ dan kontak). */
  onHelp: () => void;
  /** Tekan lama logo (menu dev di mode demo). */
  onLogoLongPress?: () => void;
}

/** Organism · header beranda wondr (M02-1, M02-2): logo, tombol Keluar, sapaan, pintasan, dan tab.
 * Tombol Pusat Bantuan di samping Keluar agar baris sapaan tidak makin sempit. */
export function HomeHeader({ name, unread, tab, onTabChange, onLogout, onNotifications, onReceipts, onHelp, onLogoLongPress }: HomeHeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.rowBetween}>
        <Pressable onLongPress={onLogoLongPress} delayLongPress={600} accessibilityHint="Tekan lama untuk menu dev (mode demo)">
          <WondrLogo />
        </Pressable>
        <View style={styles.topActions}>
          <IconButton icon="headset" label="Pusat Bantuan" variant="ghost" onPress={onHelp} style={styles.helpButton} />
          <Button label="Keluar" icon="logout" variant="outline" size="S" fullWidth={false} onPress={onLogout} />
        </View>
      </View>
      <View style={[styles.rowBetween, styles.gapTop]}>
        <View style={styles.greet}>
          <View style={styles.avatar}>
            <Text variant="label" color={palette.teal700}>
              {initials(name)}
            </Text>
          </View>
          <Text variant="h3" numberOfLines={1} style={styles.shrink}>
            Hai, {firstName(name)}!
          </Text>
        </View>
        <View style={styles.actions}>
          <HeaderIconButton icon="bell" label="Notifikasi" dot={unread} onPress={onNotifications} />
          <HeaderIconButton icon="receipt" label="Bukti Transaksi" onPress={onReceipts} />
        </View>
      </View>
      <View style={styles.gapTop}>
        <SegmentedTabs<HomeTab>
          value={tab}
          onChange={onTabChange}
          options={[
            { value: 'insights', label: 'Insights' },
            { value: 'transaksi', label: 'Transaksi' },
            { value: 'growth', label: 'Growth' },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: SCREEN_PADDING, paddingTop: 12, paddingBottom: 16 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  gapTop: { marginTop: 18 },
  greet: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: palette.teal100, alignItems: 'center', justifyContent: 'center' },
  shrink: { flexShrink: 1 },
  actions: { flexDirection: 'row', gap: 16 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  /** Area sentuh 44 pt tanpa menambah tinggi baris (tombol Keluar 32 pt). */
  helpButton: { marginVertical: -6 },
});
