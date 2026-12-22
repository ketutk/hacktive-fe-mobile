import { StyleSheet, View } from 'react-native';
import { fontFamily, palette, space } from '../../../theme';
import { Button } from '../../atoms/Button';
import { Card } from '../../atoms/Card';
import { Icon } from '../../atoms/Icon';
import { Text } from '../../atoms/Text';

export interface ReminderSummaryRowProps {
  /** Mis. "Pengingat: H-3 · 05.00 WIB". */
  title: string;
  /** Mis. "Peringatan tarif naik: aktif". */
  subtitle: string;
  /** Tautan ke pengaturan global (Q6: pengingat tidak diatur per mandat). */
  onChange: () => void;
}

/** Molecule · ringkasan pengingat (read-only) dengan tautan "Ubah". */
export function ReminderSummaryRow({ title, subtitle, onChange }: ReminderSummaryRowProps) {
  return (
    <Card elevated style={styles.card}>
      <Icon name="bell" size={20} />
      <View style={styles.flex}>
        <Text variant="bodySm" style={styles.bold}>
          {title}
        </Text>
        <Text variant="caption" color={palette.gray600}>
          {subtitle}
        </Text>
      </View>
      <Button label="Ubah" variant="textLink" size="S" fullWidth={false} onPress={onChange} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, flexDirection: 'row', gap: space[3], alignItems: 'center' },
  flex: { flex: 1 },
  bold: { fontFamily: fontFamily.bold },
});
