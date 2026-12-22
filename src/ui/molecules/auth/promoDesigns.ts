import type { ImageSourcePropType } from 'react-native';
import type { PromoDesign } from '../../../features/content/types';
import { palette } from '../../../theme';

export interface PromoDesignSpec {
  background: string;
  chip: string;
  image: ImageSourcePropType;
  /** Isi gambar untuk pembaca layar, karena nominal promonya hanya ada di dalam gambar. */
  imageLabel: string;
}

/**
 * Tampilan tiap desain banner bergambar. Gambar: 621×655 px (3×), wilayah lingkaran yang terlihat di layar 390 pt.
 * Desain baru = nama di `PROMO_DESIGNS`, gambar di `assets/banners/`, dan satu entri di sini.
 */
export const PROMO_DESIGN_SPECS: Record<PromoDesign, PromoDesignSpec> = {
  travel: {
    background: palette.promoPeach,
    chip: palette.promoPeachChip,
    image: require('../../../../assets/banners/travel.jpg'),
    imageLabel: 'Diskon hingga Rp2,6 juta dengan Kartu BNI',
  },
  kuliner: {
    background: palette.promoLavender,
    chip: palette.promoLavenderChip,
    image: require('../../../../assets/banners/kuliner.jpg'),
    imageLabel: 'Hemat hingga Rp250 ribu dengan QRIS wondr dan Kartu BNI',
  },
};
