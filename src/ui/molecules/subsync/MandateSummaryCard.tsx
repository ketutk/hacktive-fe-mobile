import { StyleSheet, View } from 'react-native';
import { palette, space, type StatusTone } from '../../../theme';
import { Card } from '../../atoms/Card';
import { StatusChip } from '../../atoms/StatusChip';
import { BillerLogo } from '../../atoms/BillerLogo';
import { Text } from '../../atoms/Text';

interface Common {
  category: string;
  billerCode?: string;
  name: string;
  chip: { label: string; tone: StatusTone };
}

export type MandateSummaryCardProps = Common &
  (
    | {
        /** Keadaan normal: logo besar di tengah, nominal besar, keterangan siklus. */
        kind: 'normal';
        /** Nominal terformat ("±Rp650.000"); `null` = tagihan dinamis belum terbit ("Menunggu tagihan"). */
        amount: string | null;
        /** Mis. "Didebet tiap tgl 25 · berikutnya 25 Des 2026". */
        cycleText: string;
      }
    | {
        /** Keadaan gagal (M-16): logo kiri, tanggal jatuh tempo, total besar + chip status. */
        kind: 'failing';
        dueText: string;
        total: string;
      }
  );

/** Molecule · kartu kepala Detail Langganan (Figma 17-16452 normal, 17-18536 gagal). Hanya presentasi. */
export function MandateSummaryCard(props: MandateSummaryCardProps) {
  const { category, billerCode, name, chip } = props;
  if (props.kind === 'failing') {
    return (
      <Card elevated style={styles.failing}>
        <View style={styles.row}>
          <BillerLogo category={category} billerCode={billerCode} size={56} />
          <View style={styles.flex}>
            <Text variant="title" numberOfLines={1}>
              {name}
            </Text>
            <Text variant="caption" color={palette.gray600}>
              {props.dueText}
            </Text>
          </View>
        </View>
        <View style={[styles.row, styles.between]}>
          <Text variant="h1" style={styles.tabular}>
            {props.total}
          </Text>
          <StatusChip label={chip.label} tone={chip.tone} />
        </View>
      </Card>
    );
  }
  return (
    <Card elevated style={styles.normal}>
      <BillerLogo category={category} billerCode={billerCode} size={64} />
      <Text variant="title" style={styles.mt4}>
        {name}
      </Text>
      <StatusChip label={chip.label} tone={chip.tone} style={styles.center} />
      {props.amount === null ? (
        // KNOWN-ISSUES #15: BE belum menyimpan nominal inquiry untuk mandat DYNAMIC baru.
        <Text variant="h3" style={styles.mt4}>
          Menunggu tagihan
        </Text>
      ) : (
        <Text variant="display" style={styles.mt4}>
          {props.amount}
        </Text>
      )}
      <Text variant="caption" color={palette.gray600} align="center">
        {props.cycleText}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  failing: { padding: space[4], gap: 14 },
  normal: { padding: 20, alignItems: 'center', gap: space[2] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  between: { justifyContent: 'space-between' },
  flex: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  mt4: { marginTop: space[1] },
  center: { alignSelf: 'center' },
});
