import type { ReactElement } from 'react';
import { FlatList, StyleSheet, View, type RefreshControlProps } from 'react-native';
import { palette, radius, shadow, space } from '../../theme';
import { NotificationItem, type NotificationItemProps } from '../molecules/NotificationItem';
import { SkeletonRows } from '../molecules/SkeletonRows';
import { useScreenLayout } from '../layout/ScreenLayoutContext';
import { QueryStateView, queryPhase, type QueryEmpty, type QueryLike } from './QueryContent';

export interface NotificationEntry extends Omit<NotificationItemProps, 'divider'> {
  id: number;
}

export interface NotificationListProps {
  entries: NotificationEntry[];
  query: QueryLike<unknown>;
  errorTitle: string;
  empty: QueryEmpty;
  refreshControl?: ReactElement<RefreshControlProps>;
}

/** Padding dalam kartu (sama dengan Card atom). */
const CARD_PAD = space[4];

/**
 * Organism · inbox notifikasi (M-11) berbasis FlatList (maks. 50 item dari API).
 *
 * Semua item tampil dalam SATU kartu putih ber-bayangan. Bayangan per sel akan menimbulkan
 * garis di antar-item, dan margin pada contentContainer tidak ikut dihitung panjang gulir,
 * maka latar kartu digambar sekali sebagai view absolut di belakang sel (lewat slot header)
 * dan seluruh jarak memakai padding.
 */
export function NotificationList({ entries, query, errorTitle, empty, refreshControl }: NotificationListProps) {
  const layout = useScreenLayout();
  const phase = queryPhase(query, () => entries.length === 0);
  const ready = phase === 'ready';
  const last = entries.length - 1;
  return (
    <FlatList
      data={ready ? entries : []}
      keyExtractor={(n) => String(n.id)}
      refreshControl={refreshControl}
      contentContainerStyle={
        ready
          ? { paddingHorizontal: layout.horizontal + CARD_PAD, paddingTop: layout.top + CARD_PAD, paddingBottom: layout.bottom + CARD_PAD }
          : { paddingHorizontal: layout.horizontal, paddingTop: layout.top, paddingBottom: layout.bottom }
      }
      ListHeaderComponent={ready ? <View /> : undefined}
      ListHeaderComponentStyle={ready ? [styles.cardBg, { top: layout.top, bottom: layout.bottom, left: layout.horizontal, right: layout.horizontal }] : undefined}
      ListEmptyComponent={
        ready ? undefined : (
          <QueryStateView phase={phase} error={query.error} errorTitle={errorTitle} onRetry={() => void query.refetch()} empty={empty} skeleton={<SkeletonRows variant="notification" />} />
        )
      }
      renderItem={({ item: { id: _id, ...n }, index }) => <NotificationItem {...n} divider={index < last} />}
    />
  );
}

const styles = StyleSheet.create({
  cardBg: { position: 'absolute', backgroundColor: palette.white, borderRadius: radius.card, ...shadow.card },
});
