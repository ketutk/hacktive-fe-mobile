import { StyleSheet } from 'react-native';
import type { StatusTone } from '../../theme';
import { StatusChip } from '../atoms/StatusChip';
import { ListItem } from './ListItem';
import { Text } from '../atoms/Text';
import { BillerLogo } from '../atoms/BillerLogo';

export interface TransactionItemProps {
  billerName: string;
  category: string;
  billerCode?: string;
  /** Baris kedua, sudah diformat (tanggal · rekening tersamar). */
  subtitle: string;
  /** Nominal yang sudah diformat (Rp…). */
  amount: string;
  status: { label: string; tone: StatusTone };
  onPress?: () => void;
  divider?: boolean;
}

/** Molecule · satu baris transaksi autodebet: logo biller, nama, tanggal, nominal, chip status. */
export function TransactionItem({ billerName, category, billerCode, subtitle, amount, status, onPress, divider }: TransactionItemProps) {
  return (
    <ListItem
      divider={divider}
      left={<BillerLogo category={category} billerCode={billerCode} />}
      title={billerName}
      subtitle={subtitle}
      right={
        <Text variant="title" style={styles.amount}>
          {amount}
        </Text>
      }
      rightSub={<StatusChip label={status.label} tone={status.tone} />}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  amount: { fontVariant: ['tabular-nums'] },
});
