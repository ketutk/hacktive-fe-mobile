import { Pressable, StyleSheet } from 'react-native';
import { palette, radius, shadow } from '../../../theme';
import { Icon } from '../../atoms/Icon';
import { Text } from '../../atoms/Text';

/** Molecule · tombol pil "QRIS" gelap di Beranda (dipasang di slot `floating` + `FloatingAction`). */
export function QrisButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="QRIS" onPress={onPress} style={({ pressed }) => [styles.qris, pressed && styles.pressed]}>
      <Icon name="scan" size={20} color={palette.white} />
      <Text variant="title" color={palette.white}>
        QRIS
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  qris: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: palette.brandInk, borderRadius: radius.pill, paddingHorizontal: 24, height: 52, ...shadow.fab },
  pressed: { opacity: 0.85 },
});
