import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import type { CustomerAccount } from '../../../api/accounts.api';
import { SCREEN_PADDING, palette, radius } from '../../../theme';
import { AccountCard } from '../../molecules/home/AccountCard';
import { Icon } from '../../atoms/Icon';
import { Text } from '../../atoms/Text';
import { formatAccountType } from '../../../utils/format';

const TILE_W = 84;
const CARD_W = 234;
const GAP = 12;

/** Carousel "Rekening transaksi kamu" (M02-3): tile Lihat Portfolio, kartu rekening, intip kartu berikutnya. */
export function AccountCarousel({ accounts, onPortfolio }: { accounts: CustomerAccount[]; onPortfolio: () => void }) {
  const [page, setPage] = useState(0);
  const pages = accounts.length + 1;

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const x = e.nativeEvent.contentOffset.x;
    const p = x < TILE_W / 2 ? 0 : 1 + Math.round((x - TILE_W - GAP) / (CARD_W + GAP));
    setPage(Math.max(0, Math.min(pages - 1, p)));
  }

  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING, gap: GAP }}
        snapToOffsets={[0, ...accounts.map((_, i) => TILE_W + GAP + i * (CARD_W + GAP))]}
        decelerationRate="fast"
        onScroll={onScroll}
        scrollEventThrottle={32}
      >
        <Pressable accessibilityRole="button" accessibilityLabel="Lihat Portfolio" onPress={onPortfolio} style={styles.tile}>
          <View style={styles.tileIcon}>
            <Icon name="portfolio" size={18} />
          </View>
          <Text variant="label">{'Lihat\nPortfolio'}</Text>
        </Pressable>
        {accounts.map((a, i) => (
          <AccountCard key={a.accountId} accountType={formatAccountType(a.accountType)} accountNumber={a.accountNumber} balance={a.balance} primary={i === 0} width={CARD_W} />
        ))}
      </ScrollView>
      {pages > 1 ? (
        <View style={styles.dots}>
          {Array.from({ length: pages }, (_, i) => (
            <View key={i} style={[styles.dot, i === page && styles.dotActive]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { width: TILE_W, borderRadius: radius.card, backgroundColor: palette.teal100, padding: 12, justifyContent: 'space-between', minHeight: 150 },
  tileIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: palette.white, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 14 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: palette.gray300 },
  dotActive: { backgroundColor: palette.gray900 },
});
