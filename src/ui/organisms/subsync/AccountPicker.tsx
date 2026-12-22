import { StyleSheet, View } from 'react-native';
import type { CustomerAccount } from '../../../api/accounts.api';
import { maskAccount } from '../../../features/subsync/derive';
import { palette, radius, space } from '../../../theme';
import { formatAccountType } from '../../../utils/format';
import { formatRp } from '../../../utils/money';
import { StatusChip } from '../../atoms/StatusChip';
import { RadioCard } from '../../molecules/RadioCard';
import { Skeleton } from '../../atoms/Skeleton';
import { Banner } from '../../molecules/Banner';
import { Text } from '../../atoms/Text';

export interface AccountPickerProps {
  accounts: CustomerAccount[];
  loading: boolean;
  /** Pesan error siap tampil; `null` bila tidak ada error. */
  errorText: string | null;
  onRetry: () => void;
  selectedId: number | null;
  onSelect: (accountId: number) => void;
  title?: string;
}

/**
 * Organism · pemilih rekening sumber dana (RadioCard per rekening, rekening pertama = "Utama").
 * Tiga keadaan: memuat (skeleton), gagal (Banner + Coba lagi), daftar.
 */
export function AccountPicker({ accounts, loading, errorText, onRetry, selectedId, onSelect, title = 'Sumber dana' }: AccountPickerProps) {
  return (
    <View style={styles.section}>
      <Text variant="title">{title}</Text>
      {loading ? (
        <Skeleton height={64} rounded={radius.alert} />
      ) : errorText !== null ? (
        <Banner tone="danger" message={errorText} actionLabel="Coba lagi" onAction={onRetry} />
      ) : (
        accounts.map((a, i) => (
          <RadioCard key={a.accountId} selected={a.accountId === selectedId} onPress={() => onSelect(a.accountId)}>
            <View style={styles.row}>
              <View style={styles.flex}>
                <Text variant="title" numberOfLines={1}>
                  {formatAccountType(a.accountType)} {maskAccount(a.accountNumber)}
                </Text>
                <Text variant="caption" color={palette.gray600}>
                  Saldo {formatRp(a.balance)}
                </Text>
              </View>
              {i === 0 ? <StatusChip label="Utama" tone="neutral" /> : null}
            </View>
          </RadioCard>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space[3] },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space[2] },
  flex: { flex: 1 },
});
