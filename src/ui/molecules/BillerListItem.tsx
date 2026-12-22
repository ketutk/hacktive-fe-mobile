import { StyleSheet, View } from 'react-native';
import { palette, radius } from '../../theme';
import { StatusChip } from '../atoms/StatusChip';
import { Icon } from '../atoms/Icon';
import { ListItem } from './ListItem';
import { BillerLogo } from '../atoms/BillerLogo';

/** `available`: bisa didaftarkan · `registered`: sudah punya mandat · `maintenance`: biller sedang perbaikan. */
export type BillerAvailability = 'available' | 'registered' | 'maintenance';

export interface BillerListItemProps {
  name: string;
  subtitle: string;
  category: string;
  billerCode?: string;
  availability: BillerAvailability;
  onPress: () => void;
  divider?: boolean;
}

/** Molecule · baris katalog biller (M-05) dengan tiga keadaan ketersediaan. */
export function BillerListItem({ name, subtitle, category, billerCode, availability, onPress, divider }: BillerListItemProps) {
  const down = availability === 'maintenance';
  return (
    <ListItem
      divider={divider}
      title={name}
      subtitle={subtitle}
      subtitleLines={2}
      left={down ? <MaintenanceLogo /> : <BillerLogo category={category} billerCode={billerCode} size={44} />}
      right={down ? <StatusChip label="Sedang perbaikan" tone="neutral" /> : availability === 'registered' ? <StatusChip label="Terdaftar" tone="success" /> : undefined}
      chevron={availability === 'available'}
      onPress={onPress}
    />
  );
}

/** Logo netral abu-abu untuk biller yang tidak bisa dipilih. */
function MaintenanceLogo() {
  return (
    <View style={styles.logo} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Icon name="tv" size={24} color={palette.gray500} />
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: palette.gray50, alignItems: 'center', justifyContent: 'center' },
});
