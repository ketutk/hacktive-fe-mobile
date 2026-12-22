import { StyleSheet, View } from 'react-native';
import { palette, space } from '../../../theme';
import type { ReminderChoice } from '../../../utils/reminder';
import { Card } from '../../atoms/Card';
import { Text } from '../../atoms/Text';
import { ReminderPicker } from './ReminderPicker';

/** Molecule · kartu "Pengingat default" di Pengaturan Notifikasi (M-10): judul, keterangan, pilihan H-x. */
export function ReminderSettingCard({ value, onChange }: { value: ReminderChoice; onChange: (v: ReminderChoice) => void }) {
  return (
    <Card elevated style={styles.card}>
      <View>
        <Text variant="title">Pengingat default</Text>
        <Text variant="caption" color={palette.gray600}>
          Berlaku untuk semua produk. Dikirim pukul 05.00 WIB.
        </Text>
      </View>
      <ReminderPicker value={value} onChange={onChange} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: space[4], gap: space[3] },
});
