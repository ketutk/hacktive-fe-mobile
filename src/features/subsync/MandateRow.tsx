import { View } from 'react-native';
import { palette } from '../../theme';
import { BillerLogo, MoneyText, StatusChip, Text } from '../../ui';
import { ListItem } from '../../ui/ListItem';
import type { ChipSpec } from './derive';

/** Baris langganan: logo kategori, nama, sub-teks, nominal & chip di kanan. */
export function MandateRow({
  category,
  billerCode,
  name,
  subtitle,
  amount,
  approx,
  chip,
  divider = true,
  subtitleLines,
  onPress,
}: {
  category: string;
  billerCode?: string;
  name: string;
  subtitle: string;
  amount: string;
  /** Nominal DYNAMIC: tampilkan "±". */
  approx?: boolean;
  chip?: ChipSpec;
  divider?: boolean;
  subtitleLines?: number;
  onPress?: () => void;
}) {
  return (
    <ListItem
      left={<BillerLogo category={category} billerCode={billerCode} size={44} />}
      title={name}
      subtitle={subtitle}
      divider={divider}
      subtitleLines={subtitleLines}
      onPress={onPress}
      right={
        <View style={{ flexDirection: 'row' }}>
          {approx ? (
            <Text variant="title" color={palette.gray900}>
              ±
            </Text>
          ) : null}
          <MoneyText amount={amount} variant="title" />
        </View>
      }
      rightSub={chip ? <StatusChip label={chip.label} tone={chip.tone} /> : undefined}
    />
  );
}
