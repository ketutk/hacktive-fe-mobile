import { StyleSheet } from 'react-native';
import { statusTones } from '../../../theme';
import { Card } from '../../atoms/Card';
import { KeyValueRow } from '../KeyValueRow';

export interface MandateInfoCardProps {
  customerRef: string;
  /** Mis. "Taplus Muda ••4321". */
  accountLabel: string;
  /** Label pengingat global ("H-3"); `null` selama preferensi belum termuat (tampil "…"). */
  reminder: string | null;
  /** `null` selama preferensi belum termuat (tampil "…"). */
  priceHikeAlert: boolean | null;
  /** Teks verifikasi, mis. "Biometrik · 12 Des 2026" atau "Belum". */
  verifiedText: string;
  verified: boolean;
  mandateNumber: string;
  /** Baris pengingat & peringatan tarif membuka Pengaturan Notifikasi. */
  onOpenSettings: () => void;
}

/** Molecule · kartu info mandat di Detail Langganan (M-09): ID pelanggan, rekening, pengingat, verifikasi, no. mandat. */
export function MandateInfoCard({ customerRef, accountLabel, reminder, priceHikeAlert, verifiedText, verified, mandateNumber, onOpenSettings }: MandateInfoCardProps) {
  return (
    <Card elevated style={styles.card}>
      <KeyValueRow variant="list" divider label="ID pelanggan" value={customerRef} />
      <KeyValueRow variant="list" divider label="Rekening sumber" value={accountLabel} />
      <KeyValueRow variant="list" divider label="Pengingat" value={reminder ?? '…'} onPress={onOpenSettings} />
      <KeyValueRow variant="list" divider label="Peringatan tarif naik" value={priceHikeAlert === null ? '…' : priceHikeAlert ? 'Aktif' : 'Nonaktif'} onPress={onOpenSettings} />
      <KeyValueRow variant="list" divider label="Mandat terverifikasi" value={verifiedText} valueColor={verified ? statusTones.success.fg : undefined} />
      <KeyValueRow variant="list" label="No. mandat" value={mandateNumber} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: 16 },
});
