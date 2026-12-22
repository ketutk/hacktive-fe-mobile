import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { palette, radius } from '../../theme';
import { Button } from '../atoms/Button';
import { Icon, type IconName } from '../atoms/Icon';
import { Text } from '../atoms/Text';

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

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: radius.alert },
});
