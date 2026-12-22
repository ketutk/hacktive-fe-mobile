import type { ImageSourcePropType } from 'react-native';
import type { PromoDesign } from '../../../features/content/types';
import { palette } from '../../../theme';

export interface PromoDesignSpec {
  background: string;
  chip: string;
  image: ImageSourcePropType;
  /** `board` = papan promo di bawah status bar, di atasnya warna langit; `photo` = foto setinggi lingkaran. */
  fit: 'board' | 'photo';
  /** Isi gambar untuk pembaca layar, karena teks di dalam gambar tidak terbaca. */
  imageLabel: string;
}

/**
 * Tampilan tiap desain banner login. Gambar 3×, wilayah lingkaran yang terlihat di layar 390 pt:
 * `board` 621×655 px, `photo` 621×876 px (bagian atasnya tertutup status bar, jadi isi hanya dengan latar).
 * Desain baru = nama di `PROMO_DESIGNS`, gambar di `assets/banners/`, dan satu entri di sini.
 */
export const PROMO_DESIGN_SPECS: Record<PromoDesign | 'default', PromoDesignSpec> = {
  default: {
    background: palette.lime100,
    chip: palette.lime300,
    image: require('../../../../assets/banners/subsync.jpg'),
    fit: 'photo',
    imageLabel: 'Seseorang tersenyum melihat ponselnya, di samping aplikasi wondr dan gembok digital',
  },
  travel: {
    background: palette.promoPeach,
    chip: palette.promoPeachChip,
    image: require('../../../../assets/banners/travel.jpg'),
    fit: 'board',
    imageLabel: 'Diskon hingga Rp2,6 juta dengan Kartu BNI',
  },
  kuliner: {
    background: palette.promoLavender,
    chip: palette.promoLavenderChip,
    image: require('../../../../assets/banners/kuliner.jpg'),
    fit: 'board',
    imageLabel: 'Hemat hingga Rp250 ribu dengan QRIS wondr dan Kartu BNI',
  },
};
