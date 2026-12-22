import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { fontFamily, palette, radius, shadow, space, statusTones } from '../../../theme';
import { Skeleton } from '../../atoms/Skeleton';
import { Icon } from '../../atoms/Icon';
import { Text } from '../../atoms/Text';
import { KeyValueRow } from '../KeyValueRow';

const VERIFIED_GREEN = statusTones.success.fg;

export interface ActivationDetails {
  mandateNumber: string;
  /** Tanggal debet pertama terformat, atau "-". */
  firstDebit: string;
  /** Label pengingat, mis. "H-3". */
  reminder: string;
  /** Mis. "Taplus Muda ••4321". */
  account: string;
  /** `pin`: verifikasi PIN wondr (ikon kunci); `biometric`: Face ID/sidik jari. */
  verifiedBy: 'pin' | 'biometric';
  /** Mis. "Face ID · 21 Des 10.14". */
  verifiedText: string;
}

export interface ActivationDetailsCardProps {
  /** `null` = detail mandat belum termuat (5 baris skeleton). */
  details: ActivationDetails | null;
  style?: StyleProp<ViewStyle>;
}

/** Molecule · rincian mandat di layar Aktivasi Berhasil (M-08): no. mandat, debet pertama, pengingat, rekening, verifikasi. */
export function ActivationDetailsCard({ details, style }: ActivationDetailsCardProps) {
  return (
    <View style={[styles.card, style]}>
      {!details ? (
        <View style={styles.skeleton} accessibilityLabel="Memuat" accessibilityRole="progressbar">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} height={14} />
          ))}
        </View>
      ) : (
        <>
          <KeyValueRow label="No. mandat" value={details.mandateNumber} />
          <KeyValueRow label="Debet pertama" value={details.firstDebit} />
          <KeyValueRow label="Pengingat" value={details.reminder} />
          <KeyValueRow label="Rekening" value={details.account} />
          <KeyValueRow
            label="Verifikasi"
            value={
              <View style={styles.verified}>
                <Icon name={details.verifiedBy === 'pin' ? 'key' : 'faceId'} size={14} color={VERIFIED_GREEN} />
                <Text variant="bodySm" color={VERIFIED_GREEN} style={styles.bold}>
                  {details.verifiedText}
                </Text>
              </View>
            }
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: space[4], gap: 14, borderRadius: radius.alert, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.gray200, ...shadow.xs },
  skeleton: { gap: 14 },
  verified: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  bold: { fontFamily: fontFamily.bold },
});
