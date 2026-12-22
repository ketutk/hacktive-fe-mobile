import { View } from 'react-native';
import { Icon } from '../../atoms/Icon';
import { ListItem } from '../../molecules/ListItem';
import { BottomSheet } from '../Overlays';

export interface ReceiptShareSheetProps {
  visible: boolean;
  onClose: () => void;
  onWhatsApp: () => void;
  onCopy: () => void;
  onSaveImage: () => void;
}

/** Organism · pilihan bagikan struk. Sheet menutup dulu, lalu aksi dijalankan (urutan sama dengan sebelum refactor). */
export function ReceiptShareSheet({ visible, onClose, onWhatsApp, onCopy, onSaveImage }: ReceiptShareSheetProps) {
  const pick = (fn: () => void) => () => {
    onClose();
    fn();
  };
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Bagikan struk">
      <View>
        <ListItem title="WhatsApp" subtitle="Kirim ringkasan struk" left={<Icon name="chat" />} chevron onPress={pick(onWhatsApp)} />
        <ListItem title="Salin ringkasan" subtitle="Tempel di aplikasi lain" left={<Icon name="copy" />} chevron onPress={pick(onCopy)} />
        <ListItem title="Simpan gambar" subtitle="Bagikan tangkapan struk" left={<Icon name="image" />} chevron divider={false} onPress={pick(onSaveImage)} />
      </View>
    </BottomSheet>
  );
}
