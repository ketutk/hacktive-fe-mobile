import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { contactHref } from '../src/features/content/validate';
import type { HelpContact } from '../src/features/content/types';
import { useRemoteContent } from '../src/hooks/useRemoteContent';
import { palette } from '../src/theme';
import { Card, Icon, Text } from '../src/ui/atoms';
import { ListItem, SectionHeader } from '../src/ui/molecules';
import { AppBar, Dialog, FaqList, HelpContactCard, useToast } from '../src/ui/organisms';
import { ScreenTemplate } from '../src/ui/templates';

/**
 * Pusat Bantuan: FAQ dan kontak resmi. Rute publik (lihat `PUBLIC_ROUTES` di `app/_layout.tsx`), jadi bisa
 * dibuka dari layar Login, dari beranda, dan saat aplikasi terkunci. Tidak memuat data akun apa pun.
 * Container: konten dari `useRemoteContent` (bawaan dulu, lalu Firestore bila aktif dan valid) dan
 * konfirmasi sebelum membuka aplikasi telepon/email.
 */
export default function HelpScreen() {
  const toast = useToast();
  const router = useRouter();
  const { data: faq } = useRemoteContent('helpFaq');
  const { data: contacts } = useRemoteContent('helpContacts');
  const [pending, setPending] = useState<HelpContact | null>(null);

  const close = () => setPending(null);
  const confirm = async () => {
    const c = pending;
    setPending(null);
    if (!c) return;
    try {
      await Linking.openURL(contactHref(c));
    } catch {
      // Mis. simulator atau perangkat tanpa aplikasi telepon/email: tampilkan kontaknya saja.
      toast.show(c.type === 'phone' ? `Tidak bisa membuka telepon. Hubungi ${c.value}` : `Tidak bisa membuka email. Kirim ke ${c.value}`, 'info');
    }
  };

  const isPhone = pending?.type === 'phone';

  return (
    <ScreenTemplate header={<AppBar title="Pusat Bantuan" back />}>
      <View style={styles.section}>
        <SectionHeader title="Pertanyaan Umum" />
        <FaqList items={faq} />
      </View>

      <View style={styles.section}>
        <SectionHeader title="Cabang & ATM" />
        <Card style={styles.rowCard}>
          <ListItem
            left={<Icon name="mapPin" size={22} color={palette.teal700} />}
            title="Cari cabang & ATM"
            subtitle="Alamat, jam buka, dan rute"
            chevron
            divider={false}
            onPress={() => router.push('/branches')}
          />
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Hubungi Kami" />
        <HelpContactCard contacts={contacts} onContact={setPending} />
        <Text variant="caption" color={palette.gray600}>
          BNI tidak pernah meminta PIN, password, atau kode OTP. Jangan berikan kepada siapa pun, termasuk yang mengaku petugas BNI.
        </Text>
      </View>

      <Dialog
        visible={!!pending}
        title={isPhone ? `Telepon ${pending?.label ?? ''}?` : `Kirim email ke ${pending?.label ?? ''}?`}
        message={pending ? (isPhone ? `Kamu akan menelepon ${pending.value}.` : `Aplikasi email akan dibuka dengan alamat ${pending.value}.`) : undefined}
        onClose={close}
        layout="row"
        actions={[
          { label: 'Batal', variant: 'outline', onPress: close },
          { label: isPhone ? 'Telepon' : 'Buka Email', variant: 'dark', onPress: () => void confirm() },
        ]}
      />
    </ScreenTemplate>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  /** Baris di dalam kartu sudah punya padding vertikal sendiri. */
  rowCard: { paddingVertical: 0 },
});
