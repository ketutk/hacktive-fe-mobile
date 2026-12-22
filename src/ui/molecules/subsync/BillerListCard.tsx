import { StyleSheet } from 'react-native';
import { Card } from '../../atoms/Card';
import { BillerListItem, type BillerListItemProps } from '../BillerListItem';

export interface BillerListCardItem extends Omit<BillerListItemProps, 'divider'> {
  key: string | number;
}

/** Molecule · kartu berisi baris `BillerListItem` dengan pemisah antar-baris (katalog M-05). */
export function BillerListCard({ items }: { items: BillerListCardItem[] }) {
  return (
    <Card elevated style={styles.card}>
      {items.map(({ key, ...item }, i) => (
        <BillerListItem key={key} {...item} divider={i < items.length - 1} />
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  // Card bawaan padding 16; baris ListItem punya padding vertikal sendiri.
  card: { paddingHorizontal: 14 },
});
