import { StyleSheet, View } from 'react-native';
import type { CustomerAccount } from '../../../api/accounts.api';
import { SCREEN_PADDING, radius } from '../../../theme';
import { errorMessage } from '../../../utils/errors';
import { Skeleton } from '../../atoms/Skeleton';
import { Banner } from '../../molecules/Banner';
import { SectionHeader } from '../../molecules/SectionHeader';
import type { QueryLike } from '../QueryContent';
import { AccountCarousel } from './AccountCarousel';

export interface AccountsSectionProps {
  /** Hasil query rekening (dijalankan layar). */
  accounts: QueryLike<CustomerAccount[]>;
  onSeeAll: () => void;
  onPortfolio: () => void;
}

/**
 * Organism · seksi "Rekening transaksi kamu" di Beranda (M02-3): judul + skeleton / banner gagal / carousel.
 * Banner hanya bila belum ada data sama sekali; data lama tetap tampil saat refetch gagal.
 */
export function AccountsSection({ accounts, onSeeAll, onPortfolio }: AccountsSectionProps) {
  return (
    <>
      <View style={styles.padded}>
        <SectionHeader title="Rekening transaksi kamu" actionLabel="Lihat semua" onAction={onSeeAll} />
      </View>
      <View style={styles.accounts}>
        {accounts.isLoading ? (
          <View style={[styles.padded, styles.row]}>
            <Skeleton width={84} height={150} rounded={radius.card} />
            <Skeleton width={234} height={150} rounded={radius.card} />
          </View>
        ) : accounts.isError && !accounts.data ? (
          <View style={styles.padded}>
            <Banner tone="danger" title="Rekening gagal dimuat" message={errorMessage(accounts.error)} actionLabel="Coba lagi" onAction={() => void accounts.refetch()} />
          </View>
        ) : (
          <AccountCarousel accounts={accounts.data ?? []} onPortfolio={onPortfolio} />
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  padded: { paddingHorizontal: SCREEN_PADDING },
  row: { flexDirection: 'row', gap: 12 },
  accounts: { marginTop: 12 },
});
