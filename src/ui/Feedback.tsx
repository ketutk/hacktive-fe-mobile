import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import { palette, radius } from '../theme';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/** Skeleton shimmer 1.2 dtk loop (Design System §6). */
export function Skeleton({ width = '100%', height = 16, rounded = 8, style }: { width?: DimensionValue; height?: number; rounded?: number; style?: StyleProp<ViewStyle> }) {
  const o = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(o, { toValue: 1, duration: 600, easing: Easing.linear, useNativeDriver: true }),
        Animated.timing(o, { toValue: 0.5, duration: 600, easing: Easing.linear, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [o]);
  return <Animated.View accessibilityElementsHidden style={[{ width, height, borderRadius: rounded, backgroundColor: palette.gray50, opacity: o }, style]} />;
}

export type BannerTone = 'info' | 'warning' | 'danger' | 'lime';

const BANNER: Record<BannerTone, { bg: string; fg: string; icon: IconName; iconColor: string }> = {
  info: { bg: palette.infoBg, fg: palette.gray900, icon: 'info', iconColor: palette.info },
  warning: { bg: palette.warningBg, fg: palette.gray900, icon: 'warning', iconColor: palette.warning },
  danger: { bg: palette.dangerBg, fg: palette.gray900, icon: 'alertCircle', iconColor: palette.danger },
  lime: { bg: palette.lime100, fg: palette.gray900, icon: 'info', iconColor: palette.gray900 },
};

/** Banner / callout (Design System §4.5): radius 16, ikon semantik, aksi opsional. */
export function Banner({
  tone = 'info',
  title,
  message,
  actionLabel,
  onAction,
  children,
}: {
  tone?: BannerTone;
  title?: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  children?: ReactNode;
}) {
  const t = BANNER[tone];
  return (
    <View style={[styles.banner, { backgroundColor: t.bg }]} accessibilityRole={tone === 'danger' ? 'alert' : undefined}>
      <Icon name={t.icon} size={22} color={t.iconColor} />
      <View style={{ flex: 1, gap: 4 }}>
        {title ? <Text variant="title">{title}</Text> : null}
        {message ? (
          <Text variant="bodySm" color={palette.gray800}>
            {message}
          </Text>
        ) : null}
        {children}
        {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} variant="outline" size="S" fullWidth={false} style={{ marginTop: 8 }} /> : null}
      </View>
    </View>
  );
}

/** Empty state: ikon dalam lingkaran teal-100, judul, pesan, CTA opsional. */
export function EmptyState({
  icon = 'calendar',
  title,
  message,
  actionLabel,
  onAction,
}: {
  icon?: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name={icon} size={48} color={palette.teal700} />
      </View>
      <Text variant="h3" align="center">
        {title}
      </Text>
      {message ? (
        <Text variant="body" color={palette.gray600} align="center">
          {message}
        </Text>
      ) : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} style={{ marginTop: 8, alignSelf: 'stretch' }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: radius.alert },
  empty: { alignItems: 'center', gap: 12, paddingVertical: 40, paddingHorizontal: 24 },
  emptyIcon: { width: 112, height: 112, borderRadius: 56, backgroundColor: palette.teal100, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
});
