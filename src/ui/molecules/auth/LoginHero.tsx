import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SCREEN_PADDING, palette } from '../../../theme';
import { DateChip } from '../../Chip';
import { Text } from '../../Text';

export interface LoginHeroProps {
  /** Label periode, mis. "1 Des – 31 Des". */
  periodLabel: string;
  title: string;
  subtitle: string;
}

/**
 * Molecule · banner hero layar Login (M-01): latar lime menerus ke belakang status bar,
 * jadi molecule ini menambahkan inset atas sendiri (layar memakai ScreenTemplate tanpa tepi atas).
 */
export function LoginHero({ periodLabel, title, subtitle }: LoginHeroProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.hero, { paddingTop: insets.top + 40 }]}>
      <View style={styles.circle} pointerEvents="none" />
      <DateChip label={periodLabel} />
      <Text variant="h1" style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text variant="bodySm" style={styles.subtitle}>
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
  title: { marginTop: 18, fontSize: 24, lineHeight: 31 },
  subtitle: { marginTop: 10 },
});
