import { StyleSheet, View } from 'react-native';
import { fontFamily, palette, radius, shadow, statusTones } from '../../../theme';
import { Icon, type IconName } from '../../atoms/Icon';
import { Text } from '../../atoms/Text';
import type { ActivationErrorKind } from '../../../features/subsync/activation-form';
import { KeyValueRow } from '../KeyValueRow';

/** Didefinisikan bersama state form aktivasi; diekspor ulang agar pemakai UI tetap bisa mengimpornya dari sini. */
export type { ActivationErrorKind };

const SPEC: Record<ActivationErrorKind, { pill: string; icon: IconName; accent: string; pillBg: string; pillFg: string; code: string; status: string }> = {
  // M-17 · Figma 16-11608
  timeout: { pill: 'Gangguan Koneksi Biller', icon: 'wifiOff', accent: palette.orange400, pillBg: palette.peach200, pillFg: palette.orange700, code: '504 Gateway Timeout', status: 'Belum dibuat' },
  // M-18 · tidak ada di Figma, mengikuti pola M-17 (Q4)
  duplicate: { pill: 'Sudah Terdaftar', icon: 'badgeCheck', accent: palette.info, pillBg: palette.infoBg, pillFg: statusTones.info.fg, code: '409 Conflict', status: 'Sudah aktif' },
};

/** Kartu error aktivasi: aksen kiri berwarna, pil jenis gangguan, jam kejadian, dan tiga baris fakta. */
export function ActivationErrorCard({ kind, time, title, message }: { kind: ActivationErrorKind; time: string; title: string; message: string }) {
  const s = SPEC[kind];
  return (
    <View style={[styles.card, { borderLeftColor: s.accent }]} accessibilityRole="alert">
      <View style={styles.head}>
        <View style={[styles.pill, { backgroundColor: s.pillBg }]}>
          <Icon name={s.icon} size={14} color={s.pillFg} />
          <Text variant="caption" color={s.pillFg} style={{ fontFamily: fontFamily.bold }}>
            {s.pill}
          </Text>
        </View>
        <Text variant="caption" color={palette.gray600}>
          {time}
        </Text>
      </View>
      <Text variant="h3" style={{ marginTop: 12 }}>
        {title}
      </Text>
      <Text variant="bodySm" color={palette.gray800} style={{ marginTop: 6 }}>
        {message}
      </Text>
      <View style={styles.facts}>
        <KeyValueRow label="Kode" value={s.code} />
        <KeyValueRow label="Status mandat" value={s.status} />
        <KeyValueRow label="Dana terpotong" value="Tidak ada" valueColor={palette.success} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: palette.white, borderRadius: radius.card, borderLeftWidth: 5, padding: 16, ...shadow.card },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
  facts: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: palette.gray200, gap: 10 },
});
