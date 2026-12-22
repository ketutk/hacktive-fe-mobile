import { Image, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { PromoDesign } from '../../../features/content/types';
import { SCREEN_PADDING, fontFamily, palette } from '../../../theme';
import { DateChip } from '../../atoms/DateChip';
import { Text } from '../../atoms/Text';
import type { LoginHeroProps } from './LoginHero';
import { PROMO_DESIGN_SPECS } from './promoDesigns';

export interface LoginPromoHeroProps extends LoginHeroProps {
  design: PromoDesign;
  /** Lebar slide; ukuran gambar mengikuti lebar ini. */
  width: number;
}

/** Ukuran pada lebar acuan 390 pt, diukur dari layar login wondr. */
const REF_WIDTH = 390;
/** Di layar lebar gambar berhenti membesar, supaya tidak melewati tepi bawah hero. */
const MAX_SCALE = 1.12;
const CIRCLE = 292;
/** Bagian lingkaran di kanan layar. */
const CIRCLE_RIGHT = -85;
/** Bagian lingkaran di atas gambar; hanya warna langit. */
const IMAGE_TOP = 73.5;
const IMAGE = { width: 207, height: 218.3 };
/** Jarak tepi atas gambar ke papan promo. Papan diletakkan tepat di bawah status bar. */
const BOARD_TOP = 34;
/** Tinggi lengkungan tepi bawah. */
const CURVE = 21;
const TITLE_LINES = 3;
const TITLE_LINE_HEIGHT = 20;

/**
 * Molecule · banner promo bergambar di layar Login (M-01): teks di kiri, gambar dalam lingkaran di kanan atas, tepi bawah
 * melengkung. Tingginya mengikuti `LoginHero` supaya layar tidak melompat saat banner digeser.
 */
export function LoginPromoHero({ design, width, periodLabel, title, subtitle, topInset = 0, style }: LoginPromoHeroProps) {
  const spec = PROMO_DESIGN_SPECS[design];
  const s = Math.min(width / REF_WIDTH, MAX_SCALE);
  const size = CIRCLE * s;
  // Teks berhenti di tepi kiri lingkaran. Judul mengecil sampai muat, jadi tidak menimpa gambar di layar sempit atau huruf besar.
  const textWidth = width - size - CIRCLE_RIGHT * s - SCREEN_PADDING;
  return (
    <View style={[styles.hero, { paddingTop: topInset + 40 }, style]}>
      <View style={[styles.fill, { backgroundColor: spec.background }]} />
      <Svg style={styles.curve} width={width} height={CURVE + 1} viewBox={`0 0 100 ${CURVE + 1}`} preserveAspectRatio="none">
        <Path d={`M0 0 H100 V1 Q50 ${CURVE * 2 + 1} 0 1 Z`} fill={spec.background} />
      </Svg>
      <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, right: CIRCLE_RIGHT * s, top: topInset - (BOARD_TOP + IMAGE_TOP) * s }]}>
        <Image
          source={spec.image}
          style={{ position: 'absolute', left: 0, top: IMAGE_TOP * s, width: IMAGE.width * s, height: IMAGE.height * s }}
          fadeDuration={0}
          accessible
          accessibilityRole="image"
          accessibilityLabel={spec.imageLabel}
        />
      </View>
      <DateChip label={periodLabel} color={spec.chip} compact />
      <Text variant="title" style={[styles.title, { maxWidth: textWidth }]} accessibilityRole="header" numberOfLines={TITLE_LINES} adjustsFontSizeToFit minimumFontScale={0.6}>
        {title}
      </Text>
      <Text variant="label" style={[styles.subtitle, { maxWidth: textWidth }]} numberOfLines={2}>
        {subtitle}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { paddingHorizontal: SCREEN_PADDING, paddingBottom: 56, overflow: 'hidden' },
  // Baris 1 pt teratas lengkungan bertumpuk dengan kotak ini, supaya tidak ada garis tipis di sambungannya.
  fill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: CURVE },
  curve: { position: 'absolute', left: 0, bottom: 0 },
  circle: { position: 'absolute', overflow: 'hidden', backgroundColor: palette.promoSky },
  title: { fontFamily: fontFamily.extrabold, marginTop: 14, lineHeight: TITLE_LINE_HEIGHT, minHeight: TITLE_LINE_HEIGHT * TITLE_LINES },
  subtitle: { marginTop: 10 },
});
