import { StyleSheet, View } from 'react-native';
import { palette, space } from '../../../theme';
import { BillerLogo } from '../../atoms/BillerLogo';
import { Text } from '../../atoms/Text';

export interface BillerHeaderProps {
  category: string;
  billerCode?: string;
  name: string;
  /** Mis. "Telco & Internet · Nominal berubah". */
  subtitle: string;
}

/** Molecule · kepala halaman aktivasi: logo biller 56 + nama + kategori/sifat tagihan. */
export function BillerHeader({ category, billerCode, name, subtitle }: BillerHeaderProps) {
  return (
    <View style={styles.row}>
      <BillerLogo category={category} billerCode={billerCode} size={56} />
      <View style={styles.flex}>
        <Text variant="h3" numberOfLines={1} accessibilityRole="header">
          {name}
        </Text>
        <Text variant="bodySm" color={palette.gray600}>
          {subtitle}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  flex: { flex: 1 },
});
