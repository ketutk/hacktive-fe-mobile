import { StyleSheet, View } from 'react-native';
import { palette, space } from '../../../theme';
import { Button } from '../../atoms/Button';
import type { IconName } from '../../atoms/Icon';
import { BottomSheet } from '../Overlays';
import { Text } from '../../atoms/Text';

export interface BiometricFailSheetProps {
  visible: boolean;
  onClose: () => void;
  /** "Face ID" / "Sidik jari". */
  methodTitle: string;
  methodIcon: IconName;
  /** T-3: biometrik belum aktif/terdaftar di perangkat (bukan sekadar tidak dikenali) → tanpa tombol coba lagi. */
  unavailable: boolean;
  onRetry: () => void;
  onUseEmail: () => void;
}

/** Organism · sheet saat buka kunci biometrik gagal: coba lagi atau masuk dengan email (M01-3). */
export function BiometricFailSheet({ visible, onClose, methodTitle, methodIcon, unavailable, onRetry, onUseEmail }: BiometricFailSheetProps) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title={`${methodTitle} ${unavailable ? 'belum tersedia' : 'tidak dikenali'}`}>
      <Text variant="body" color={palette.gray600}>
        {unavailable
          ? `${methodTitle} belum aktif di perangkat ini. Aktifkan di Pengaturan perangkat, atau masuk dengan email dan password yang terdaftar.`
          : 'Coba pindai lagi, atau masuk dengan email dan password yang terdaftar.'}
      </Text>
      <View style={styles.actions}>
        {unavailable ? null : <Button label="Coba lagi" icon={methodIcon} onPress={onRetry} />}
        <Button label="Masuk dengan email" variant="outline" onPress={onUseEmail} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  actions: { gap: space[3], marginTop: space[6] },
});
