import { View } from "react-native";
import { palette } from "../../../theme";
import { BillerLogo } from "../../atoms/BillerLogo";
import { MoneyText } from "../../atoms/MoneyText";
import { StatusChip } from "../../atoms/StatusChip";
import { Text } from "../../atoms/Text";
import { ListItem } from "../ListItem";
import type { ChipSpec } from "../../../features/subsync/derive";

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
  /** Nominal DYNAMIC: tampilkan "±". Nominal 0 (belum ada tagihan, KNOWN-ISSUES #15) tampil "Menunggu tagihan". */
  approx?: boolean;
  chip?: ChipSpec;
  divider?: boolean;
  subtitleLines?: number;
  onPress?: () => void;
}) {
  return (
    <ListItem
      left={
        <BillerLogo category={category} billerCode={billerCode} size={44} />
      }
      title={name}
      subtitle={subtitle}
      divider={divider}
      subtitleLines={subtitleLines}
      onPress={onPress}
      right={
        approx && Number(amount) === 0 ? (
          <Text variant="bodySm" color={palette.gray600}>
            Menunggu tagihan
          </Text>
        ) : (
          <View style={{ flexDirection: "row" }}>
            {approx ? (
              <Text variant="title" color={palette.gray900}>
                ±
              </Text>
            ) : null}
            <MoneyText amount={amount} variant="title" />
          </View>
        )
      }
      rightSub={
        chip ? <StatusChip label={chip.label} tone={chip.tone} /> : undefined
      }
    />
  );
}
