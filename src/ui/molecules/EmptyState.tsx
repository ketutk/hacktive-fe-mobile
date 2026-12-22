import { StyleSheet, View } from 'react-native';
import { palette } from '../../theme';
import { Button } from '../atoms/Button';
import { Icon, type IconName } from '../atoms/Icon';
import { Text } from '../atoms/Text';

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
  empty: { alignItems: 'center', gap: 12, paddingVertical: 40, paddingHorizontal: 24 },
  emptyIcon: { width: 112, height: 112, borderRadius: 56, backgroundColor: palette.teal100, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
});
