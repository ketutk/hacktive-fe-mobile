import { StyleSheet, View } from 'react-native';
import { palette, radius } from '../../../theme';
import { Button } from '../../atoms/Button';
import { Icon, type IconName } from '../../atoms/Icon';
import { Text } from '../../atoms/Text';

export type AlertKind = 'priceHike' | 'lowFunds' | 'failed';

const KIND: Record<AlertKind, { bg: string; icon: IconName; iconColor: string }> = {
  priceHike: { bg: palette.warningBg, icon: 'trendUp', iconColor: palette.warning },
  lowFunds: { bg: palette.dangerBg, icon: 'wallet', iconColor: palette.dangerStrong },
  failed: { bg: palette.dangerBg, icon: 'alertCircle', iconColor: palette.dangerStrong },
};

export interface AlertAction {
  label: string;
  onPress: () => void;
  primary?: boolean;
}

/** Kartu Smart Alert di carousel "Perlu dicek" (kenaikan tarif, saldo kurang, debet gagal). */
export function AlertCard({
  kind,
  title,
  subtitle,
  actions,
  width = 300,
}: {
  kind: AlertKind;
  title: string;
  subtitle: string;
  actions: AlertAction[];
  width?: number;
}) {
  const k = KIND[kind];
  return (
    <View style={[styles.card, { backgroundColor: k.bg, width }]}>
      <View style={styles.head}>
        <Icon name={k.icon} size={24} color={k.iconColor} />
        <View style={{ flex: 1 }}>
          <Text variant="title" numberOfLines={2}>
            {title}
          </Text>
          <Text variant="bodySm" color={palette.gray800} numberOfLines={2}>
            {subtitle}
          </Text>
        </View>
      </View>
      <View style={styles.actions}>
        {actions.map((a) => (
          <Button key={a.label} label={a.label} onPress={a.onPress} size="S" fullWidth={false} variant={a.primary ? 'dark' : 'outline'} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.alert, padding: 16, gap: 12 },
  head: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  actions: { flexDirection: 'row', gap: 8 },
});
