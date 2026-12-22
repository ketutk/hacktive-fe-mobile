import { StyleSheet, View } from 'react-native';
import { radius, space } from '../../../theme';
import { Card } from '../../atoms/Card';
import { Skeleton } from '../../atoms/Skeleton';

/** Molecule · placeholder saat data biller form aktivasi dimuat: bentuk `BillerHeader` + kolom ID pelanggan. */
export function ActivationFormSkeleton() {
  return (
    <View style={styles.loading} accessibilityLabel="Memuat" accessibilityRole="progressbar">
      <View style={styles.head}>
        <Skeleton width={56} height={56} rounded={radius.tile} />
        <View style={styles.headLines}>
          <Skeleton width="50%" height={18} />
          <Skeleton width="70%" height={12} />
        </View>
      </View>
      <Skeleton height={52} rounded={radius.input} />
    </View>
  );
}

/** Molecule · placeholder saat cek tagihan berjalan; bentuknya mengikuti `InquiryResultCard`. */
export function InquiryResultSkeleton() {
  return (
    <Card elevated style={styles.pending}>
      <Skeleton width="40%" height={12} />
      <Skeleton width="60%" height={20} />
      <Skeleton width="45%" height={14} />
      <Skeleton height={14} />
      <Skeleton height={14} />
    </Card>
  );
}

const styles = StyleSheet.create({
  loading: { gap: space[4] },
  head: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  headLines: { gap: space[2], flex: 1 },
  pending: { padding: space[4], gap: space[3] },
});
