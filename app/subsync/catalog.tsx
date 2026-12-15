import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BillerCategory, CustomerBiller } from '../../src/api/billers.api';
import { billerSubtitle, maintenanceMessage } from '../../src/features/subsync/activation';
import { getNow } from '../../src/utils/clock';
import { CATEGORY_FILTERS } from '../../src/features/subsync/derive';
import { useBillers, useMandates } from '../../src/hooks/queries';
import { useScreenRefresh } from '../../src/hooks/useScreenRefresh';
import { SCREEN_PADDING, palette, radius } from '../../src/theme';
import { AppBar, BillerLogo, Card, EmptyState, ErrorBanner, FilterChips, Icon, ListItem, Skeleton, StatusChip, Text, TextInput, useToast } from '../../src/ui';

type Filter = (typeof CATEGORY_FILTERS)[number]['value'];

/** M-05 Katalog Biller · Figma 2-619 (M05-1…M05-3). Param `category` dipakai tombol "Tambah tagihan lain" di M-08. */
export default function CatalogScreen() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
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
  const loading = active.isLoading;
  const failed = active.isError ? active.error : null;

  const open = (b: CustomerBiller) => {
    if (b.status === 'MAINTENANCE') return toast.show(maintenanceMessage(b, getNow()), 'info');
    const mandateId = registered.get(b.billerId);
    if (mandateId) return router.push({ pathname: '/subsync/[mandateId]', params: { mandateId: String(mandateId) } });
    router.push({ pathname: '/subsync/activate/[billerId]', params: { billerId: String(b.billerId) } });
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppBar title="Tambah Autodebet" back />
      <ScrollView refreshControl={refreshControl} contentContainerStyle={{ paddingBottom: insets.bottom + 32 }} keyboardShouldPersistTaps="handled">
        <View style={{ paddingHorizontal: SCREEN_PADDING, gap: 12, paddingBottom: 12 }}>
          <TextInput value={search} onChangeText={setSearch} placeholder="Cari layanan atau tagihan" pill leftIcon="search" autoCapitalize="none" autoCorrect={false} returnKeyType="search" />
        </View>
        <FilterChips options={CATEGORY_FILTERS} value={filter} onChange={setFilter} />

        <View style={{ paddingHorizontal: SCREEN_PADDING, marginTop: 16, gap: 12 }}>
          {failed ? (
            <ErrorBanner title="Katalog belum bisa dimuat" error={failed} onRetry={() => void active.refetch()} />
          ) : loading ? (
            <Card style={{ padding: 16, gap: 16 }}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={styles.skelRow}>
                  <Skeleton width={40} height={40} rounded={radius.md} />
                  <View style={{ flex: 1, gap: 8 }}>
                    <Skeleton width="55%" height={16} />
                    <Skeleton width="75%" height={12} />
                  </View>
                </View>
              ))}
            </Card>
          ) : items.length === 0 ? (
            <EmptyState icon="search" title="Layanan tidak ditemukan" message={search ? `Tidak ada hasil untuk “${search.trim()}”. Coba kata kunci lain.` : 'Belum ada layanan di kategori ini.'} actionLabel={search ? 'Hapus pencarian' : undefined} onAction={search ? () => setSearch('') : undefined} />
          ) : (
            <Card elevated style={{ paddingHorizontal: 14 }}>
              {items.map((b, i) => {
                const down = b.status === 'MAINTENANCE';
                const isRegistered = registered.has(b.billerId);
                return (
                  <ListItem
                    key={b.billerId}
                    divider={i < items.length - 1}
                    title={b.displayName}
                    subtitle={billerSubtitle(b)}
                    subtitleLines={2}
                    left={down ? <DisabledLogo /> : <BillerLogo category={b.category} billerCode={b.billerCode} size={44} />}
                    right={down ? <StatusChip label="Sedang perbaikan" tone="neutral" /> : isRegistered ? <StatusChip label="Terdaftar" tone="success" /> : undefined}
                    chevron={!down && !isRegistered}
                    onPress={() => open(b)}
                  />
                );
              })}
            </Card>
          )}

          {hasMaintenance && !loading ? (
            <View style={styles.note}>
              <Icon name="info" size={16} color={palette.gray600} />
              <Text variant="caption" color={palette.gray600} style={{ flex: 1 }}>
                Layanan “Sedang perbaikan” tidak bisa didaftarkan untuk sementara.
              </Text>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

function DisabledLogo() {
  return (
    <View style={styles.disabledLogo} accessibilityElementsHidden>
      <Icon name="tv" size={24} color={palette.gray500} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.gray25 },
  skelRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  note: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', paddingHorizontal: 4 },
  disabledLogo: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: palette.gray50, alignItems: 'center', justifyContent: 'center' },
});
