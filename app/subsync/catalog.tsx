import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { BillerCategory, CustomerBiller } from '../../src/api/billers.api';
import { billerSubtitle, maintenanceMessage } from '../../src/features/subsync/activation';
import { getNow } from '../../src/utils/clock';
import { CATEGORY_FILTERS } from '../../src/features/subsync/derive';
import { useBillers, useMandates } from '../../src/hooks/queries';
import { useScreenRefresh } from '../../src/hooks/useScreenRefresh';
import { SCREEN_PADDING, space } from '../../src/theme';
import { Card, TextInput, useToast } from '../../src/ui';
import { BillerListItem, FilterChips, InlineHint } from '../../src/ui/molecules';
import { AppBar, QueryContent } from '../../src/ui/organisms';
import { ScreenTemplate } from '../../src/ui/templates';

type Filter = (typeof CATEGORY_FILTERS)[number]['value'];

/**
 * M-05 Katalog Biller · Figma 2-619 (M05-1…M05-3). Param `category` dipakai tombol "Tambah tagihan lain" di M-08.
 * Container: dua query biller (aktif + perbaikan) digabung jadi satu daftar; kolom cari dan chip kategori
 * kini tetap di atas (subHeader) agar tidak ikut bergulir.
 */
export default function CatalogScreen() {
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ category?: string }>();
  const initial = (CATEGORY_FILTERS.some((f) => f.value === params.category) ? params.category : 'ALL') as Filter;
  const [filter, setFilter] = useState<Filter>(initial);
  const [search, setSearch] = useState('');

  const category = filter === 'ALL' ? undefined : (filter as BillerCategory);
  const active = useBillers({ category, search: search.trim() || undefined });
  // BE hanya mengembalikan satu status per permintaan; biller perbaikan diambil terpisah (M05-3).
  const maintenance = useBillers({ category, search: search.trim() || undefined, status: 'MAINTENANCE' });
  const mandates = useMandates();
  // Q-A: status biller (MAINTENANCE) bisa berubah di BE saat katalog terbuka.
  const refreshControl = useScreenRefresh([active, maintenance, mandates]);

  const registered = useMemo(() => {
    const map = new Map<number, number>();
    for (const m of mandates.data ?? []) if (m.status !== 'TERMINATED' && !map.has(m.billerId)) map.set(m.billerId, m.mandateId);
    return map;
  }, [mandates.data]);

  // Dua kueri bisa diperbarui di waktu berbeda: biller yang baru berganti status sempat ada di keduanya
  // (key ganda). Satu baris per biller, diambil dari kueri yang paling baru.
  const items: CustomerBiller[] = useMemo(() => {
    const activeItems = active.data?.items ?? [];
    const downItems = maintenance.data?.items ?? [];
    const downNewer = maintenance.dataUpdatedAt >= active.dataUpdatedAt;
    const downIds = new Set(downItems.map((b) => b.billerId));
    const activeIds = new Set(activeItems.map((b) => b.billerId));
    return [
      ...activeItems.filter((b) => !(downNewer && downIds.has(b.billerId))),
      ...downItems.filter((b) => downNewer || !activeIds.has(b.billerId)),
    ];
  }, [active.data, active.dataUpdatedAt, maintenance.data, maintenance.dataUpdatedAt]);
  const hasMaintenance = items.some((b) => b.status === 'MAINTENANCE');

  const open = (b: CustomerBiller) => {
    if (b.status === 'MAINTENANCE') return toast.show(maintenanceMessage(b, getNow()), 'info');
    const mandateId = registered.get(b.billerId);
    if (mandateId) return router.push({ pathname: '/subsync/[mandateId]', params: { mandateId: String(mandateId) } });
    router.push({ pathname: '/subsync/activate/[billerId]', params: { billerId: String(b.billerId) } });
  };

  return (
    <ScreenTemplate
      keyboard
      refreshControl={refreshControl}
      header={<AppBar title="Tambah Autodebet" back />}
      subHeader={
        <View style={styles.search}>
          <View style={styles.searchInput}>
            <TextInput value={search} onChangeText={setSearch} placeholder="Cari layanan atau tagihan" pill leftIcon="search" autoCapitalize="none" autoCorrect={false} returnKeyType="search" />
          </View>
          <FilterChips options={CATEGORY_FILTERS} value={filter} onChange={setFilter} />
        </View>
      }
      gap={space[3]}
    >
      <QueryContent
        query={{ data: active.data ? items : undefined, isLoading: active.isLoading, isError: active.isError, error: active.error, refetch: active.refetch }}
        errorTitle="Katalog belum bisa dimuat"
        isEmpty={(list) => list.length === 0}
        empty={{
          icon: 'search',
          title: 'Layanan tidak ditemukan',
          message: search ? `Tidak ada hasil untuk “${search.trim()}”. Coba kata kunci lain.` : 'Belum ada layanan di kategori ini.',
          actionLabel: search ? 'Hapus pencarian' : undefined,
          onAction: search ? () => setSearch('') : undefined,
        }}
      >
        {(list) => (
          <>
            <Card elevated style={styles.card}>
              {list.map((b, i) => (
                <BillerListItem
                  key={b.billerId}
                  name={b.displayName}
                  subtitle={billerSubtitle(b)}
                  category={b.category}
                  billerCode={b.billerCode}
                  availability={b.status === 'MAINTENANCE' ? 'maintenance' : registered.has(b.billerId) ? 'registered' : 'available'}
                  divider={i < list.length - 1}
                  onPress={() => open(b)}
                />
              ))}
            </Card>
            {hasMaintenance ? <InlineHint>Layanan “Sedang perbaikan” tidak bisa didaftarkan untuk sementara.</InlineHint> : null}
          </>
        )}
      </QueryContent>
    </ScreenTemplate>
  );
}

const styles = StyleSheet.create({
  search: { gap: space[3] },
  searchInput: { paddingHorizontal: SCREEN_PADDING },
  // Card bawaan padding 16; baris ListItem punya padding vertikal sendiri.
  card: { paddingHorizontal: 14 },
});
