import { View } from 'react-native';
import { categoryColors, radius, type CategoryKey } from '../../theme';
import { Icon, type IconName } from '../Icon';

const CATEGORY_ICON: Record<CategoryKey, IconName> = {
  STREAMING: 'play',
  SAAS: 'cloud',
  UTILITIES: 'zap',
  TELCO: 'wifi',
  LIFESTYLE: 'dumbbell',
  DUES: 'shield',
};

/** Ikon khusus per kode biller (seed BE). Fallback ke ikon kategori. */
const BILLER_ICON: Record<string, IconName> = {
  SPOTIFY_PREM: 'music',
  NETFLIX_STD: 'film',
  PLN_POST: 'zap',
  TELKOM_INDI: 'wifi',
};

/** Logo biller: tile bulat-kotak berwarna kategori, ikon hitam (Design System §1.5, §4.6). */
export function BillerLogo({ category, billerCode, size = 40 }: { category: string; billerCode?: string; size?: number }) {
  const key = (category in categoryColors ? category : 'SAAS') as CategoryKey;
  const icon = (billerCode && BILLER_ICON[billerCode]) || CATEGORY_ICON[key];
  return (
    <View
      accessibilityElementsHidden
      style={{
        width: size,
        height: size,
        borderRadius: size >= 56 ? radius.tile : radius.md,
        backgroundColor: categoryColors[key],
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={icon} size={Math.round(size * 0.5)} />
    </View>
  );
}
