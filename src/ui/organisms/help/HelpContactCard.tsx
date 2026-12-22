import { StyleSheet } from 'react-native';
import type { HelpContact } from '../../../features/content/types';
import { palette } from '../../../theme';
import { Card } from '../../atoms/Card';
import { Icon } from '../../atoms/Icon';
import { ListItem } from '../../molecules/ListItem';

export interface HelpContactCardProps {
  /** Kontak yang sudah lolos validasi: nomor/email sudah dinormalkan, domain email masuk daftar izin. */
  contacts: HelpContact[];
  /** Kontak diketuk; layar menampilkan konfirmasi sebelum membuka telepon/email. */
  onContact: (contact: HelpContact) => void;
}

/** Organism · kartu kontak Pusat Bantuan (telepon dan email) dengan nomor/alamat lengkap terlihat. */
export function HelpContactCard({ contacts, onContact }: HelpContactCardProps) {
  return (
    <Card style={styles.card}>
      {contacts.map((c, i) => (
        <ListItem
          key={c.id}
          left={<Icon name={c.type === 'phone' ? 'phone' : 'send'} size={22} color={palette.teal700} />}
          title={c.label}
          subtitle={c.hours ? `${c.value} · ${c.hours}` : c.value}
          chevron
          divider={i < contacts.length - 1}
          onPress={() => onContact(c)}
        />
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  /** Baris di dalam kartu sudah punya padding vertikal sendiri. */
  card: { paddingVertical: 0 },
});
