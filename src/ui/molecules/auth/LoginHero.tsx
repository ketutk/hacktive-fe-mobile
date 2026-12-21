import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SCREEN_PADDING, palette } from '../../../theme';
import { DateChip } from '../../Chip';
import { Text } from '../../Text';

export interface LoginHeroProps {
  /** Label periode, mis. "1 Des – 31 Des". */
  periodLabel: string;
  title: string;
  subtitle: string;
  /** Gaya tambahan kotak hero, mis. `flexGrow: 1` agar semua slide carousel sama tinggi. */
  style?: StyleProp<ViewStyle>;
}

/** Judul dan subjudul dibatasi 2 baris (validator konten juga menolak judul > 2 baris). */
const MAX_LINES = 2;
const TITLE_LINE_HEIGHT = 31;

/**
 * Molecule · banner hero layar Login (M-01): latar lime menerus ke belakang status bar,
 * jadi molecule ini menambahkan inset atas sendiri (layar memakai ScreenTemplate tanpa tepi atas).
 * Area judul selalu setinggi 2 baris, jadi tinggi hero tidak melompat saat konten promo dari Firestore
 * menggantikan konten bawaan atau saat banner digeser.
 */
export function LoginHero({ periodLabel, title, subtitle, style }: LoginHeroProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.hero, { paddingTop: insets.top + 40 }, style]}>
      <View style={styles.circle} pointerEvents="none" />
      <DateChip label={periodLabel} />
      <Text variant="h1" style={styles.title} accessibilityRole="header" numberOfLines={MAX_LINES}>
        {title}
      </Text>
      <Text variant="bodySm" style={styles.subtitle} numberOfLines={MAX_LINES}>
        {subtitle}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: palette.lime100,
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: 56,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: 'hidden',
  },
  circle: { position: 'absolute', width: 300, height: 300, borderRadius: 150, right: -80, top: -30, backgroundColor: palette.lime300 },
  title: { marginTop: 18, fontSize: 24, lineHeight: TITLE_LINE_HEIGHT, minHeight: TITLE_LINE_HEIGHT * MAX_LINES },
  subtitle: { marginTop: 10 },
});
