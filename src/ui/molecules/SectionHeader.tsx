import { View } from 'react-native';
import { Button } from '../atoms/Button';
import { Text } from '../atoms/Text';

/** Judul seksi + tautan oranye di kanan ("Lihat semua", "Atur"). */
export function SectionHeader({ title, actionLabel, onAction }: { title: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 }}>
      <Text variant="h3" style={{ flexShrink: 1 }}>
        {title}
      </Text>
      {actionLabel && onAction ? <Button label={actionLabel} variant="textLink" size="S" fullWidth={false} onPress={onAction} /> : null}
    </View>
  );
}
