import { Image, StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { PromoDesign } from '../../../features/content/types';
import { SCREEN_PADDING, fontFamily, palette } from '../../../theme';
import { DateChip } from '../../atoms/DateChip';
import { Text } from '../../atoms/Text';
import { PROMO_DESIGN_SPECS } from './promoDesigns';

export interface LoginHeroProps {
  /** Label periode, mis. "1 Des – 31 Des". */
  periodLabel: string;
  title: string;
  subtitle: string;
  /** Kosong = desain bawaan (latar lime, foto wondr). */
  design?: PromoDesign;
  /** Lebar slide; ukuran gambar mengikuti lebar ini. */
  width: number;
  /**
   * Inset atas (safe-area) yang ditambahkan ke padding atas. Latar menerus ke belakang status bar,
   * jadi pemakai (organism) yang membaca safe-area dan mengirimkannya; molecule tidak membaca safe-area sendiri.
   */
  topInset?: number;
  /** Gaya tambahan kotak hero, mis. `flexGrow: 1` agar semua slide carousel sama tinggi. */
  style?: StyleProp<ViewStyle>;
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
const IMAGE_WIDTH = 207;
/** Jarak tepi atas gambar ke papan promo. Papan diletakkan tepat di bawah status bar. */
const BOARD_TOP = 34;
/** Tinggi lengkungan tepi bawah. */
const CURVE = 21;
const TITLE_LINES = 3;
const TITLE_LINE_HEIGHT = 20;
/** Lebih longgar dari varian `label`, supaya ekor huruf (y, g) tidak terpotong saat huruf diperbesar. */
const SUBTITLE_LINE_HEIGHT = 18;
const SUBTITLE_GAP = 10;
/** Tinggi minimum di luar inset atas. */
const MIN_HEIGHT = 244;

/**
 * Molecule · banner hero layar Login (M-01): teks di kiri, gambar dalam lingkaran di kanan atas, tepi bawah melengkung.
 * Semua desain memakai tata letak yang sama; yang berbeda hanya warna dan gambarnya. Area teks selalu cukup untuk judul
 * 3 baris, jadi tinggi hero tidak melompat saat konten Firestore menggantikan banner bawaan.
 */
export function LoginHero({ design, width, periodLabel, title, subtitle, topInset = 0, style }: LoginHeroProps) {
  const { fontScale } = useWindowDimensions();
  const spec = PROMO_DESIGN_SPECS[design ?? 'default'];
  const s = Math.min(width / REF_WIDTH, MAX_SCALE);
  const size = CIRCLE * s;
  // Teks berhenti di tepi kiri lingkaran. Judul mengecil sampai muat, jadi tidak menimpa gambar di layar sempit atau huruf besar.
  const textWidth = width - size - CIRCLE_RIGHT * s - SCREEN_PADDING;
  const imageTop = spec.fit === 'photo' ? 0 : IMAGE_TOP * s;
  const textHeight = (TITLE_LINE_HEIGHT * TITLE_LINES + SUBTITLE_LINE_HEIGHT) * fontScale + SUBTITLE_GAP;
  return (
    <View style={[styles.hero, { paddingTop: topInset + 40, minHeight: topInset + MIN_HEIGHT }, style]}>
      <View style={[styles.fill, { backgroundColor: spec.background }]} />
      <Svg style={styles.curve} width={width} height={CURVE + 1} viewBox={`0 0 100 ${CURVE + 1}`} preserveAspectRatio="none">
        <Path d={`M0 0 H100 V1 Q50 ${CURVE * 2 + 1} 0 1 Z`} fill={spec.background} />
      </Svg>
      <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, right: CIRCLE_RIGHT * s, top: topInset - (BOARD_TOP + IMAGE_TOP) * s }]}>
        <Image
          source={spec.image}
          style={{ position: 'absolute', left: 0, top: imageTop, width: IMAGE_WIDTH * s, height: size - imageTop }}
          fadeDuration={0}
          accessible
          accessibilityRole="image"
          accessibilityLabel={spec.imageLabel}
        />
      </View>
      <DateChip label={periodLabel} color={spec.chip} />
      <View style={[styles.text, { minHeight: textHeight, maxWidth: textWidth }]}>
        <Text variant="title" style={styles.title} accessibilityRole="header" numberOfLines={TITLE_LINES} adjustsFontSizeToFit minimumFontScale={0.6}>
          {title}
        </Text>
        <Text variant="label" style={styles.subtitle} numberOfLines={2}>
          {subtitle}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { paddingHorizontal: SCREEN_PADDING, paddingBottom: 56, overflow: 'hidden' },
  // Baris 1 pt teratas lengkungan bertumpuk dengan kotak ini, supaya tidak ada garis tipis di sambungannya.
  fill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: CURVE },
  curve: { position: 'absolute', left: 0, bottom: 0 },
  circle: { position: 'absolute', overflow: 'hidden', backgroundColor: palette.promoSky },
  text: { marginTop: 14 },
  title: { fontFamily: fontFamily.extrabold, lineHeight: TITLE_LINE_HEIGHT },
  subtitle: { marginTop: SUBTITLE_GAP, lineHeight: SUBTITLE_LINE_HEIGHT },
});
