import type { ReactElement } from 'react';
import { FlatList, StyleSheet, View, type RefreshControlProps } from 'react-native';
import { palette, space } from '../../theme';
import { Card } from '../atoms/Card';
import { Text } from '../atoms/Text';
import { TransactionItem, type TransactionItemProps } from '../molecules/TransactionItem';
import { useScreenLayout } from '../layout/ScreenLayoutContext';
import { QueryStateView, queryPhase, type QueryEmpty, type QueryLike } from './QueryContent';

export interface TransactionRow extends Omit<TransactionItemProps, 'divider' | 'onPress'> {
  id: number;
}

export interface TransactionGroup {
  key: string;
  /** Label bulan, mis. "Desember 2026". */
  label: string;
  rows: TransactionRow[];
}

export interface TransactionListProps {
  groups: TransactionGroup[];
  /** Status query sumber (untuk error/loading); `data` cukup berupa apa pun yang terdefinisi saat siap. */
  query: QueryLike<unknown>;
  errorTitle: string;
  empty: QueryEmpty;
  refreshControl?: ReactElement<RefreshControlProps>;
  onPressItem: (id: number) => void;
}

/**
 * Organism · riwayat transaksi dikelompokkan per bulan (M-12).
 * FlatList memvirtualisasi per kelompok bulan: tiap kelompok = label + satu Card, sehingga
 * tampilan kartu ber-bayangan tetap utuh (tidak terpotong per baris).
 */
export function TransactionList({ groups, query, errorTitle, empty, refreshControl, onPressItem }: TransactionListProps) {
  const layout = useScreenLayout();
  const phase = queryPhase(query, () => groups.length === 0);
  return (
    <FlatList
      data={phase === 'ready' ? groups : []}
      keyExtractor={(g) => g.key}
      refreshControl={refreshControl}
      contentContainerStyle={{ paddingHorizontal: layout.horizontal, paddingTop: layout.top, paddingBottom: layout.bottom, gap: layout.gap }}
      ListEmptyComponent={
        phase === 'ready' ? undefined : <QueryStateView phase={phase} error={query.error} errorTitle={errorTitle} onRetry={() => void query.refetch()} empty={empty} />
      }
      renderItem={({ item: g }) => (
        <View style={styles.group}>
          <Text variant="label" color={palette.gray600} accessibilityRole="header">
            {g.label}
          </Text>
          <Card elevated style={styles.card}>
            {g.rows.map(({ id, ...row }, i) => (
              <TransactionItem key={id} {...row} divider={i < g.rows.length - 1} onPress={() => onPressItem(id)} />
            ))}
          </Card>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  group: { gap: space[2] },
  // Card bawaan padding 16 di semua sisi; baris ListItem sudah punya padding vertikal sendiri.
  card: { paddingHorizontal: space[4] },
});
