import { View } from 'react-native';
import type { MandateDTO } from '../../../api/subscriptions.api';
import { palette } from '../../../theme';
import { Icon } from '../../atoms/Icon';
import { ListItem } from '../../molecules/ListItem';
import { BottomSheet } from '../Overlays';

export interface MandateMenuSheetProps {
  visible: boolean;
  onClose: () => void;
  status: MandateDTO['status'];
  onHistory: () => void;
  onPause: () => void;
  onResume: () => void;
  onCancel: () => void;
}

/**
 * Organism · menu "⋯" Detail Langganan: riwayat, jeda/lanjutkan, hentikan (sesuai status mandat).
 * Setiap pilihan menutup sheet dulu, lalu menjalankan aksinya.
 */
export function MandateMenuSheet({ visible, onClose, status, onHistory, onPause, onResume, onCancel }: MandateMenuSheetProps) {
  const pick = (action: () => void) => () => {
    onClose();
    action();
  };
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View>
        <ListItem title="Lihat riwayat pembayaran" left={<Icon name="receipt" />} chevron divider onPress={pick(onHistory)} />
        {status === 'ACTIVE' ? <ListItem title="Jeda langganan" left={<Icon name="clock" />} chevron divider onPress={pick(onPause)} /> : null}
        {status === 'PAUSED' ? <ListItem title="Lanjutkan langganan" left={<Icon name="repeat" />} chevron divider onPress={pick(onResume)} /> : null}
        {status !== 'TERMINATED' ? <ListItem title="Hentikan jadwal" left={<Icon name="calendarX" color={palette.dangerStrong} />} chevron divider={false} onPress={pick(onCancel)} /> : null}
      </View>
    </BottomSheet>
  );
}
