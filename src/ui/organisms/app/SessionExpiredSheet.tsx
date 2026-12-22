import { StyleSheet, View } from 'react-native';
import { useAuthStore } from '../../../stores/auth.store';
import { palette } from '../../../theme';
import { BottomSheet } from '../Overlays';
import { Button } from '../../atoms/Button';
import { Icon } from '../../atoms/Icon';
import { Text } from '../../atoms/Text';

/** MX-1: sheet "Sesi berakhir" yang tidak bisa ditutup; satu-satunya jalan keluar adalah masuk lagi (→ M-01). */
export function SessionExpiredSheet() {
  const sessionExpired = useAuthStore((s) => s.sessionExpired);
  const acknowledgeSessionExpired = useAuthStore((s) => s.acknowledgeSessionExpired);
  return (
    <BottomSheet visible={sessionExpired} onClose={acknowledgeSessionExpired} dismissable={false}>
      <View style={styles.body}>
        <View style={styles.icon}>
          <Icon name="lock" size={28} color={palette.orange700} />
        </View>
        <Text variant="h3" style={{ textAlign: 'center' }}>
          Sesi kamu berakhir
        </Text>
        <Text variant="body" color={palette.gray600} style={{ textAlign: 'center' }}>
          Demi keamanan, silakan masuk lagi untuk melanjutkan. Langganan dan data kamu tetap aman.
        </Text>
      </View>
      <Button label="Masuk Lagi" onPress={acknowledgeSessionExpired} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { alignItems: 'center', gap: 12, marginBottom: 24 },
  icon: { width: 64, height: 64, borderRadius: 32, backgroundColor: palette.peach100, alignItems: 'center', justifyContent: 'center' },
});
