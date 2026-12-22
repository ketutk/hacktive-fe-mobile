import { useEffect, useRef, type ReactElement } from 'react';
import { FlatList } from 'react-native';
import type { NearbyLocation } from '../../../features/content/nearby';
import { useScreenLayout } from '../../layout/ScreenLayoutContext';
import { EmptyState } from '../../molecules/EmptyState';
import { LocationItem } from '../../molecules/help/LocationItem';
import { SkeletonRows } from '../../molecules/SkeletonRows';

export interface LocationListProps {
  /** Sudah disaring dan diurutkan (`nearbyLocations`). */
  items: NearbyLocation[];
  /** Belum ada data dan permintaan masih berjalan. */
  loading: boolean;
  /** Teks saat kosong; berbeda antara "belum ada data" dan "tidak ada untuk filter ini". */
  empty: { title: string; message: string; onRetry?: () => void };
  header?: ReactElement;
  /** Dipilih dari peta atau daftar: kartunya disorot dan digulir ke atas. */
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRoute: (location: NearbyLocation) => void;
}

/** Organism · daftar cabang dan ATM, dengan keadaan memuat dan kosong. Bergulir sendiri (layar mode `static`). */
export function LocationList({ items, loading, empty, header, selectedId, onSelect, onRoute }: LocationListProps) {
  const layout = useScreenLayout();
  const list = useRef<FlatList<NearbyLocation>>(null);
  const index = items.findIndex((l) => l.id === selectedId);

  useEffect(() => {
    if (index >= 0) list.current?.scrollToIndex({ index, viewOffset: layout.top });
  }, [index, layout.top]);

  return (
    <FlatList
      ref={list}
      data={items}
      extraData={selectedId}
      // Paling banyak 20 kartu: dirender semua supaya `scrollToIndex` selalu punya ukurannya.
      initialNumToRender={20}
      onScrollToIndexFailed={() => {}}
      keyExtractor={(l) => l.id}
      contentContainerStyle={{ paddingHorizontal: layout.horizontal, paddingTop: layout.top, paddingBottom: layout.bottom, gap: layout.gap }}
      ListHeaderComponent={header}
      ListEmptyComponent={
        loading ? (
          <SkeletonRows variant="blocks" heights={[140, 140, 140]} />
        ) : (
          <EmptyState icon="mapPin" title={empty.title} message={empty.message} actionLabel={empty.onRetry ? 'Coba lagi' : undefined} onAction={empty.onRetry} />
        )
      }
      renderItem={({ item }) => <LocationItem location={item} selected={item.id === selectedId} onSelect={() => onSelect(item.id)} onRoute={() => onRoute(item)} />}
    />
  );
}
