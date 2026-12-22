import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { palette, radius, space, statusTones } from '../../theme';
import { Button } from '../atoms/Button';
import { Icon, type IconName } from '../atoms/Icon';
import { Text } from '../atoms/Text';

/** Warna per nada. `fg` dipakai judul & isi; `icon` sedikit lebih terang dari `fg`. */
const TONES = {
  warning: { bg: palette.warningBg, fg: statusTones.warning.fg, icon: palette.warning },
  danger: { bg: palette.dangerBg, fg: palette.dangerStrong, icon: palette.danger },
  neutral: { bg: palette.gray50, fg: palette.gray800, icon: palette.gray600 },
} as const;

export type NoticeTone = keyof typeof TONES;

export interface NoticeCardProps {
  tone: NoticeTone;
  icon: IconName;
  title: string;
  /** Isi penjelasan (satu–tiga kalimat). */
  children: ReactNode;
  /** Satu aksi kecil (tombol gelap ukuran S) di bawah isi, mis. "Tetap Lanjutkan". */
  action?: { label: string; onPress: () => void };
}

/**
 * Molecule · kartu pemberitahuan berwarna (ikon + judul + isi + aksi opsional) untuk status mandat:
 * gagal bayar, menunggu percobaan ulang, tarif naik, saldo kurang, dijeda, dihentikan.
 * Beda dengan atom `Banner`: latar penuh berwarna dan tombol aksi gelap sesuai Figma M-09/M-16.
 */
export function NoticeCard({ tone, icon, title, children, action }: NoticeCardProps) {
  const t = TONES[tone];
  return (
    <View style={[styles.card, { backgroundColor: t.bg }]}>
      <Icon name={icon} size={22} color={t.icon} />
      <View style={styles.body}>
        <Text variant="title" color={t.fg}>
          {title}
        </Text>
        <Text variant="bodySm" color={t.fg}>
          {children}
        </Text>
        {action ? <Button label={action.label} size="S" variant="dark" fullWidth={false} onPress={action.onPress} style={styles.action} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.alert, padding: 14, flexDirection: 'row', gap: space[3], alignItems: 'flex-start' },
  body: { flex: 1, gap: 2 },
  action: { marginTop: space[2], alignSelf: 'flex-start' },
});
