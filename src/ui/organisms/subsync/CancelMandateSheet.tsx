import { Decimal } from 'decimal.js';
import { StyleSheet, View } from 'react-native';
import { useUpdateMandateStatus } from '../../../hooks/queries';
import { fontFamily, palette, radius } from '../../../theme';
import { BottomSheet } from '../Overlays';
import { Button } from '../../atoms/Button';
import { Icon, type IconName } from '../../atoms/Icon';
import { Text } from '../../atoms/Text';
import { useToast } from '../Toast';
import { formatDate } from '../../../utils/date';
import { errorMessage } from '../../../utils/errors';
import { formatRp } from '../../../utils/money';

export interface CancelTarget {
  mandateId: number;
  name: string;
  /** Nama singkat untuk kalimat "bayar langsung ke …". */
  brand: string;
  amount: string;
  nextDue: string;
}

/** M-19 Konfirmasi hentikan autodebet (Figma 17-16586). Permanen: hanya bisa diaktifkan lagi lewat daftar ulang. */
export function CancelMandateSheet({ target, onClose, onDone }: { target: CancelTarget | null; onClose: () => void; onDone?: () => void }) {
  const toast = useToast();
  const update = useUpdateMandateStatus();

  async function confirm() {
    if (!target) return;
    try {
      await update.mutateAsync({ mandateId: target.mandateId, status: 'TERMINATED', reason: 'USER_REQUEST' });
      toast.show(`Autodebet ${target.name} dihentikan.`, 'success');
      onClose();
      onDone?.();
    } catch (e) {
      toast.show(errorMessage(e), 'error');
    }
  }

  return (
    <BottomSheet visible={!!target} onClose={onClose} dismissable={!update.isPending}>
      {target ? (
        <View style={{ alignItems: 'center' }}>
          <View style={styles.hero}>
            <Icon name="calendarX" size={28} color={palette.dangerStrong} />
          </View>
          <Text variant="h3" align="center" style={{ marginTop: 12, marginBottom: 16 }}>
            Hentikan autodebet {target.name}?
          </Text>
          <View style={{ alignSelf: 'stretch', gap: 14 }}>
            <Point icon="close" tone="danger">
              Tagihan {formatDate(target.nextDue)} ({formatRp(new Decimal(target.amount))}) dan bulan-bulan berikutnya <Text variant="bodySm" style={styles.bold}>tidak akan dibayar otomatis</Text> oleh wondr.
            </Point>
            <Point icon="warning" tone="warning">
              Kamu perlu membayar langsung ke {target.brand} supaya akun {target.name} tidak berhenti.
            </Point>
            <Point icon="faceId" tone="neutral">
              Untuk mengaktifkan lagi, kamu perlu daftar ulang dengan verifikasi biometrik.
            </Point>
          </View>
          <Text variant="caption" color={palette.gray600} style={{ alignSelf: 'stretch', marginTop: 14 }}>
            Cuma mau berhenti sementara? Gunakan <Text variant="caption" color={palette.gray600} style={styles.bold}>Jeda Langganan</Text> di halaman detail.
          </Text>
          <View style={{ alignSelf: 'stretch', gap: 12, marginTop: 16 }}>
            <Button label="Pertahankan" size="L" onPress={onClose} disabled={update.isPending} />
            <Button label="Ya, Hentikan Jadwal" variant="danger" size="L" loading={update.isPending} onPress={() => void confirm()} />
          </View>
        </View>
      ) : null}
    </BottomSheet>
  );
}

const TONES = {
  danger: { bg: palette.dangerBg, fg: palette.danger },
  warning: { bg: palette.warningBg, fg: palette.warning },
  neutral: { bg: palette.gray50, fg: palette.gray900 },
} as const;

function Point({ icon, tone, children }: { icon: IconName; tone: keyof typeof TONES; children: React.ReactNode }) {
  const t = TONES[tone];
  return (
    <View style={styles.point}>
      <View style={[styles.pointIcon, { backgroundColor: t.bg }]}>
        <Icon name={icon} size={18} color={t.fg} />
      </View>
      <Text variant="bodySm" style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { width: 56, height: 56, borderRadius: 28, backgroundColor: palette.dangerBg, alignItems: 'center', justifyContent: 'center' },
  point: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  pointIcon: { width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  bold: { fontFamily: fontFamily.bold },
});
