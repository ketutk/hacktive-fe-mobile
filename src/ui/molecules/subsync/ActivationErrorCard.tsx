import { StyleSheet, View } from 'react-native';
import { palette, radius, shadow } from '../../../theme';
import { Icon, type IconName } from '../../Icon';
import { Text } from '../../Text';

export type ActivationErrorKind = 'timeout' | 'duplicate';

const SPEC: Record<ActivationErrorKind, { pill: string; icon: IconName; accent: string; pillBg: string; pillFg: string; code: string; status: string }> = {
  // M-17 · Figma 16-11608
  timeout: { pill: 'Gangguan Koneksi Biller', icon: 'wifiOff', accent: '#FF8737', pillBg: '#FFF1E3', pillFg: '#B5560F', code: '504 Gateway Timeout', status: 'Belum dibuat' },
  // M-18 · tidak ada di Figma, mengikuti pola M-17 (Q4)
  duplicate: { pill: 'Sudah Terdaftar', icon: 'badgeCheck', accent: palette.info, pillBg: palette.infoBg, pillFg: '#2F4CB3', code: '409 Conflict', status: 'Sudah aktif' },
};

/** Kartu error aktivasi: aksen kiri berwarna, pil jenis gangguan, jam kejadian, dan tiga baris fakta. */
export function ActivationErrorCard({ kind, time, title, message }: { kind: ActivationErrorKind; time: string; title: string; message: string }) {
  const s = SPEC[kind];
  return (
    <View style={[styles.card, { borderLeftColor: s.accent }]} accessibilityRole="alert">
      <View style={styles.head}>
        <View style={[styles.pill, { backgroundColor: s.pillBg }]}>
          <Icon name={s.icon} size={14} color={s.pillFg} />
          <Text variant="caption" color={s.pillFg} style={{ fontFamily: 'PlusJakartaSans_700Bold' }}>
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
        <Fact k="Kode" v={s.code} />
        <Fact k="Status mandat" v={s.status} />
        <Fact k="Dana terpotong" v="Tidak ada" color={palette.success} />
      </View>
    </View>
  );
}

function Fact({ k, v, color }: { k: string; v: string; color?: string }) {
  return (
    <View style={styles.fact}>
      <Text variant="bodySm" color={palette.gray600}>
        {k}
      </Text>
      <Text variant="bodySm" color={color} style={{ fontFamily: 'PlusJakartaSans_700Bold' }}>
        {v}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: palette.white, borderRadius: radius.card, borderLeftWidth: 5, padding: 16, ...shadow.card },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
  facts: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: palette.gray200, gap: 10 },
  fact: { flexDirection: 'row', justifyContent: 'space-between' },
});
