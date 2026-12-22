import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { LoginBanner } from '../../../features/content/types';
import { space } from '../../../theme';
import { LoginHero } from '../../molecules/auth/LoginHero';
import { LoginPromoHero } from '../../molecules/auth/LoginPromoHero';
import { PagerDots } from '../../atoms/PagerDots';

/** Tinggi baris titik; dipakai juga sebagai pengganjal saat hanya ada 1 banner, supaya tata letak tetap. */
const DOT_ROW_HEIGHT = 7;

export interface LoginPromoCarouselProps {
  /** Banner yang sudah lolos validasi dan terurut (bawaan atau dari Firestore). */
  banners: LoginBanner[];
  /** Label periode bila banner tidak membawa `periodLabel` sendiri, mis. "1 Des – 31 Des". */
  fallbackPeriodLabel: string;
}

/**
 * Organism · carousel promo layar Login (M-01). Pager horizontal berisi `LoginHero` (atau `LoginPromoHero` bila
 * banner membawa `design`) plus `PagerDots` yang jumlah dan posisinya mengikuti data. Geser manual saja (tidak bergeser otomatis, demi aksesibilitas);
 * dengan 1 banner tidak bisa digeser dan titik disembunyikan.
 */
export function LoginPromoCarousel({ banners, fallbackPeriodLabel }: LoginPromoCarouselProps) {
  const window = useWindowDimensions();
  // Hero menerus ke belakang status bar; inset atas dibaca di sini lalu dikirim ke molecule.
  const { top: topInset } = useSafeAreaInsets();
  const [width, setWidth] = useState(window.width);
  const [index, setIndex] = useState(0);
  const multiple = banners.length > 1;
  // Isi berganti (bawaan → Firestore): pasang ulang pager supaya kembali ke banner pertama.
  const listKey = banners.map((b) => b.id).join('|');
  const [shownKey, setShownKey] = useState(listKey);
  if (shownKey !== listKey) {
    setShownKey(listKey);
    setIndex(0);
  }

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    // Jangan dibulatkan: pager bergeser selebar layar persis, jadi selisihnya tampak sebagai garis dari banner sebelah.
    const w = e.nativeEvent.layout.width;
    if (w > 0) setWidth(w);
  }, []);

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const next = Math.min(banners.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / width)));
      setIndex((prev) => (prev === next ? prev : next));
    },
    [banners.length, width],
  );

  return (
    <View onLayout={onLayout}>
      <FlatList
        key={listKey}
        data={banners}
        keyExtractor={(b) => b.id}
        horizontal
        pagingEnabled
        scrollEnabled={multiple}
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={32}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item }) => {
          const hero = { periodLabel: item.periodLabel ?? fallbackPeriodLabel, title: item.title, subtitle: item.subtitle, topInset, style: styles.fill };
          return <View style={{ width }}>{item.design ? <LoginPromoHero {...hero} design={item.design} width={width} /> : <LoginHero {...hero} />}</View>;
        }}
      />
      <View style={styles.dots}>{multiple ? <PagerDots count={banners.length} index={index} /> : <View style={styles.dotSpacer} />}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flexGrow: 1 },
  dots: { marginTop: space[4] },
  dotSpacer: { height: DOT_ROW_HEIGHT },
});
