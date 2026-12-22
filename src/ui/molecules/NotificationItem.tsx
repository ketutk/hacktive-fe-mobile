import { Pressable, StyleSheet, View } from 'react-native';
import { palette, radius, space, statusTones } from '../../theme';
import { Button } from '../atoms/Button';
import { Icon, type IconName } from '../atoms/Icon';
import { Text } from '../atoms/Text';

/** Jenis visual notifikasi; sama dengan `NotifKind` + `lowFunds` dari features/subsync/history. */
export type NotificationTone = 'reminder' | 'priceHike' | 'success' | 'failed' | 'lowFunds' | 'other';

const TONE: Record<NotificationTone, { icon: IconName; bg: string; fg: string }> = {
  reminder: { icon: 'bell', bg: palette.infoBg, fg: palette.info },
  priceHike: { icon: 'trendUp', bg: palette.warningBg, fg: palette.warning },
  success: { icon: 'checkCircle', bg: palette.successBg, fg: palette.success },
  failed: { icon: 'alertCircle', bg: palette.dangerBg, fg: palette.danger },
  lowFunds: { icon: 'wallet', bg: palette.dangerBg, fg: palette.dangerStrong },
  other: { icon: 'bell', bg: palette.gray50, fg: palette.gray600 },
};

export interface NotificationItemProps {
  tone: NotificationTone;
  title: string;
  body: string;
  /** Waktu yang sudah diformat (mis. "04.04", "14 Des"). */
  time: string;
  unread: boolean;
  onPress: () => void;
  /** Aksi kenaikan tarif: "Lihat rincian" (+ "Jeda" bila `onPause` ada). */
  onDetail?: () => void;
  onPause?: () => void;
  /** Tautan "Lihat struk" untuk notifikasi debet. */
  onReceipt?: () => void;
  divider?: boolean;
}

/**
 * Molecule · satu baris inbox (M-11): ikon jenis, judul, waktu, titik belum-dibaca, isi, aksi opsional.
 * Semua teks sudah jadi; pemetaan DTO → teks dilakukan layar (features/subsync/history).
 */
export function NotificationItem({ tone, title, body, time, unread, onPress, onDetail, onPause, onReceipt, divider }: NotificationItemProps) {
  const t = TONE[tone];
  return (
    <View style={[styles.item, divider && styles.divider]}>
      <Pressable accessibilityRole="button" accessibilityLabel={unread ? `${title}. Belum dibaca` : title} onPress={onPress} style={styles.main}>
        <View style={[styles.iconWrap, { backgroundColor: t.bg }]}>
          <Icon name={t.icon} size={20} color={t.fg} />
        </View>
        <View style={styles.text}>
          <View style={styles.head}>
            <Text variant="title" style={styles.title} numberOfLines={2}>
              {title}
            </Text>
            <Text variant="caption" color={palette.gray600}>
              {time}
            </Text>
            {unread ? <View style={styles.dot} /> : null}
          </View>
          <Text variant="bodySm" color={palette.gray800}>
            {body}
          </Text>
        </View>
      </Pressable>
      {onDetail ? (
        <View style={styles.actions}>
          <Button label="Lihat rincian" size="S" variant="dark" fullWidth={false} onPress={onDetail} />
          {onPause ? <Button label="Jeda" size="S" variant="outline" fullWidth={false} onPress={onPause} /> : null}
        </View>
      ) : null}
      {onReceipt ? (
        <Pressable accessibilityRole="link" onPress={onReceipt} hitSlop={{ top: 14, bottom: 14, left: 8, right: 8 }} style={styles.actions}>
          <Text variant="label" color={statusTones.warning.fg}>
            Lihat struk
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  item: { paddingVertical: 14, gap: space[1] },
  divider: { borderBottomWidth: 1, borderBottomColor: palette.gray200 },
  main: { flexDirection: 'row', gap: space[3], alignItems: 'flex-start' },
  iconWrap: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: space[1] },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2] },
  title: { flex: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: palette.orange400, marginTop: 6 },
  // 52 = lebar ikon 40 + gap 12, sehingga aksi sejajar dengan judul.
  actions: { flexDirection: 'row', gap: space[2], marginTop: 6, marginLeft: 52 },
});
