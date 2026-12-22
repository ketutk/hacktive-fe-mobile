import { Pressable, StyleSheet, View } from 'react-native';
import { useCalendar } from '../../../hooks/queries';
import { attentionCount } from '../../../features/subsync/derive';
import { useLowFunds } from '../../../hooks/useLowFunds';
import { palette, radius } from '../../../theme';
import { Icon } from '../../atoms/Icon';
import { MoneyText } from '../../atoms/MoneyText';
import { Skeleton } from '../../atoms/Skeleton';
import { Text } from '../../atoms/Text';

/** Kartu promo SubSync di Beranda (M02-5): total tagihan rutin bulan ini + jumlah yang perlu dicek. */
export function SubsyncPromoCard({ onPress }: { onPress: () => void }) {
  const cal = useCalendar();
  const items = cal.data?.items ?? [];
  const low = useLowFunds();
  // Sama dengan jumlah kartu "Perlu dicek" di Ringkasan (Q-A: saldo kurang 7 hari ke depan ikut dihitung).
  const attention = attentionCount(items, low);
  const empty = cal.data !== undefined && items.length === 0;

  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Buka SubSync" onPress={onPress} style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
      <View style={styles.icon}>
        <Icon name="subsync" size={22} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="caption" color={palette.gray800}>
          {empty ? 'Kelola tagihan rutin dalam satu tempat' : 'Tagihan rutinmu bulan ini'}
        </Text>
        {cal.isLoading ? (
          <Skeleton width={140} height={24} />
        ) : cal.isError && !cal.data ? (
          <Text variant="title">Buka SubSync</Text>
        ) : empty ? (
          <Text variant="title">Atur autodebet pertamamu</Text>
        ) : (
          <MoneyText amount={cal.data?.totalEstimatedWithFees ?? '0'} variant="h3" />
        )}
      </View>
      {cal.data !== undefined && !empty ? (
        <View style={[styles.chip, attention === 0 && { backgroundColor: palette.successBg }]}>
          <Text variant="label" color={attention ? palette.orange700 : palette.success}>
            {attention ? `${attention} dicek` : 'Aman'}
          </Text>
        </View>
      ) : (
        <Icon name="next" size={20} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: radius.card, backgroundColor: palette.lime100 },
  icon: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: palette.lime200, alignItems: 'center', justifyContent: 'center' },
  chip: { backgroundColor: palette.peach100, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
});
