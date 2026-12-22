import { useMemo, useState } from 'react';
import { Linking, Platform } from 'react-native';
import { USE_MOCK } from '../src/data/config';
import { nearbyLocations, routeHref, type LocationFilter } from '../src/features/content/nearby';
import { SAMPLE_LOCATIONS } from '../src/features/content/sample-locations';
import type { HelpLocation } from '../src/features/content/types';
import { useRemoteContent } from '../src/hooks/useRemoteContent';
import { Banner, FilterChips, type FilterOption } from '../src/ui/molecules';
import { AppBar, BranchMap, Dialog, LocationList, useToast } from '../src/ui/organisms';
import { ScreenTemplate } from '../src/ui/templates';

const FILTERS: FilterOption<LocationFilter>[] = [
  { value: 'all', label: 'Semua' },
  { value: 'branch', label: 'Cabang' },
  { value: 'atm', label: 'ATM' },
];

/**
 * Cabang & ATM. Rute publik seperti Pusat Bantuan: tidak memuat data akun apa pun.
 * Container: lokasi dari Firestore (`help_locations`); mode mock memakai lokasi contoh yang diberi label.
 */
export default function BranchesScreen() {
  const toast = useToast();
  const { data, origin, loading, reload } = useRemoteContent('helpLocations');
  const [filter, setFilter] = useState<LocationFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pending, setPending] = useState<HelpLocation | null>(null);

  const isSample = USE_MOCK && origin === 'default';
  const locations = isSample ? SAMPLE_LOCATIONS : data;
  const items = useMemo(() => nearbyLocations(locations, filter, null), [locations, filter]);

  // Ganti filter = mulai lagi dari tampilan semua pin.
  const changeFilter = (f: LocationFilter) => {
    setFilter(f);
    setSelectedId(null);
  };

  const close = () => setPending(null);
  const openRoute = async () => {
    const l = pending;
    setPending(null);
    if (!l) return;
    try {
      await Linking.openURL(routeHref(l, Platform.OS));
    } catch {
      toast.show(`Tidak bisa membuka aplikasi peta. Alamat: ${l.address}`, 'info');
    }
  };

  return (
    <ScreenTemplate mode="static" header={<AppBar title="Cabang & ATM" back />} subHeader={<FilterChips options={FILTERS} value={filter} onChange={changeFilter} />}>
      {items.length > 0 ? <BranchMap locations={items} selectedId={selectedId} onSelect={setSelectedId} /> : null}
      <LocationList
        items={items}
        selectedId={selectedId}
        onSelect={setSelectedId}
        loading={loading && !isSample}
        header={isSample ? <Banner tone="warning" message="Data contoh untuk demo, bukan lokasi BNI yang sebenarnya." /> : undefined}
        empty={
          locations.length > 0
            ? { title: filter === 'atm' ? 'Belum ada ATM di daftar' : 'Belum ada cabang di daftar', message: 'Pilih Semua untuk melihat lokasi lainnya.' }
            : { title: 'Daftar lokasi belum tersedia', message: 'Periksa koneksi internetmu, lalu coba lagi.', onRetry: reload }
        }
        onRoute={setPending}
      />
      <Dialog
        visible={!!pending}
        title="Buka aplikasi peta?"
        message={pending ? `${pending.name}\n${pending.address}` : undefined}
        onClose={close}
        layout="row"
        actions={[
          { label: 'Batal', variant: 'outline', onPress: close },
          { label: 'Buka Peta', variant: 'dark', onPress: () => void openRoute() },
        ]}
      />
    </ScreenTemplate>
  );
}
