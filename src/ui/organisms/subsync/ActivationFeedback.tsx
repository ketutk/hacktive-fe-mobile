import { StyleSheet } from 'react-native';
import { fontFamily } from '../../../theme';
import { errorCode, errorMessage, errorRequestId } from '../../../utils/errors';
import { Banner } from '../../molecules/Banner';
import { Text } from '../../atoms/Text';
import { ActivationErrorCard, type ActivationErrorKind } from '../../molecules/subsync/ActivationErrorCard';

export interface ActivationFailureProps {
  kind: ActivationErrorKind;
  /** Jam kejadian, mis. "10.14". */
  time: string;
  billerName: string;
  /** Label pengingat global, mis. "H-3". */
  reminder: string;
}

/** Organism · blok error aktivasi: M-17 biller timeout (+ ajakan pengingat manual) atau M-18 mandat duplikat. */
export function ActivationFailure({ kind, time, billerName, reminder }: ActivationFailureProps) {
  if (kind === 'timeout') {
    return (
      <>
        <ActivationErrorCard
          kind="timeout"
          time={time}
          title={`${billerName} sedang tidak bisa dihubungi`}
          message={`Sistem ${billerName} sedang maintenance atau tidak merespons, jadi ID pelangganmu belum bisa diperiksa. Ini bukan kesalahan di ID yang kamu isi.`}
        />
        <Banner tone="lime">
          <Text variant="bodySm">
            Pilih <Text variant="bodySm" style={styles.bold}>pengingat manual</Text>: kami ingatkan {reminder} sebelum tanggal tagih, kamu bayar sendiri sampai koneksi {billerName} pulih.
          </Text>
        </Banner>
      </>
    );
  }
  return (
    <ActivationErrorCard
      kind="duplicate"
      time={time}
      title={`Autodebet ${billerName} sudah aktif`}
      message="Kamu sudah punya autodebet aktif untuk ID ini, jadi tidak perlu mendaftar lagi. Tidak ada dana yang terpotong."
    />
  );
}

export interface InquiryErrorBannerProps {
  error: unknown;
  billerName: string;
  onChangeId: () => void;
  onRetry: () => void;
}

/** Organism · error cek tagihan selain validasi ID: ID tidak terdaftar (ubah ID) atau gangguan umum (coba lagi + ID permintaan). */
export function InquiryErrorBanner({ error, billerName, onChangeId, onRetry }: InquiryErrorBannerProps) {
  const code = errorCode(error);
  const rid = errorRequestId(error);
  // Mock: CUSTOMER_NOT_FOUND; BE asli: mitra menolak inquiry (PARTNER_INQUIRY_REJECTED).
  if (code === 'CUSTOMER_NOT_FOUND' || code === 'PARTNER_INQUIRY_REJECTED') {
    return <Banner tone="danger" title="ID tidak terdaftar" message={`Kami tidak menemukan tagihan untuk ID ini di ${billerName}. Periksa lagi ID-mu.`} actionLabel="Ubah ID" onAction={onChangeId} />;
  }
  return <Banner tone="danger" title="Tagihan belum bisa dicek" message={`${errorMessage(error)}${rid ? ` (ID: ${rid})` : ''}`} actionLabel="Coba lagi" onAction={onRetry} />;
}

const styles = StyleSheet.create({
  bold: { fontFamily: fontFamily.bold },
});
