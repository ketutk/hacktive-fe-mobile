import { StyleSheet, View } from 'react-native';
import { palette, space } from '../../../theme';
import { Button } from '../../atoms/Button';
import { Text } from '../../atoms/Text';
import { Banner } from '../Banner';

export type NearbyState = 'idle' | 'locating' | 'ok' | 'denied' | 'blocked' | 'off' | 'failed';

export interface NearbyPromptProps {
  state: NearbyState;
  /** Jarak lokasi terdekat (sudah diformat) bila berada di luar jangkauan data; hanya dibaca saat `state` = `ok`. */
  farDistance?: string;
  /** Posisi hanya kira-kira, jadi jaraknya bisa meleset. */
  approximate?: boolean;
  onLocate: () => void;
  onOpenSettings: () => void;
}

const PROBLEM: Partial<Record<NearbyState, { message: string; settings: boolean }>> = {
  denied: { message: 'Izin lokasi belum diberikan, jadi jarak tidak bisa dihitung. Kamu tetap bisa melihat semua lokasi.', settings: false },
  blocked: { message: 'Izin lokasi dimatikan untuk aplikasi ini. Nyalakan di Pengaturan HP untuk melihat yang terdekat.', settings: true },
  off: { message: 'Layanan lokasi HP sedang mati. Nyalakan, lalu coba lagi.', settings: false },
  failed: { message: 'Posisimu belum ditemukan. Coba lagi di tempat terbuka, atau izinkan lokasi persis untuk aplikasi ini di Pengaturan HP.', settings: false },
};

/** Molecule · tombol "Gunakan lokasi saya" beserta penjelasan hasilnya. Izin baru diminta setelah tombol diketuk. */
export function NearbyPrompt({ state, farDistance, approximate, onLocate, onOpenSettings }: NearbyPromptProps) {
  const problem = PROBLEM[state];
  if (problem) {
    return (
      <Banner
        tone="info"
        message={problem.message}
        actionLabel={problem.settings ? 'Buka Pengaturan' : 'Coba lagi'}
        onAction={problem.settings ? onOpenSettings : onLocate}
      />
    );
  }
  if (state === 'ok') {
    return (
      <View style={styles.found}>
        {farDistance ? (
          <Banner tone="info" message={`Belum ada lokasi di sekitarmu dalam daftar ini. Yang terdekat berjarak ${farDistance}.`} />
        ) : (
          <Text variant="bodySm" color={palette.gray600}>
            {approximate
              ? 'Diurutkan dari yang terdekat. Posisimu hanya perkiraan, jadi jaraknya bisa meleset beberapa kilometer.'
              : 'Diurutkan dari yang terdekat. Jarak dihitung garis lurus.'}
          </Text>
        )}
        <Button label="Perbarui lokasi" variant="textLink" size="S" fullWidth={false} onPress={onLocate} />
      </View>
    );
  }
  return (
    <View style={styles.idle}>
      <Button label="Gunakan lokasi saya" icon="locate" variant="outline" size="M" loading={state === 'locating'} onPress={onLocate} />
      <Text variant="caption" color={palette.gray600}>
        Lokasimu dipakai untuk mengurutkan daftar dan menampilkan peta di sekitarmu dari OpenStreetMap. Kami tidak menyimpannya.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  idle: { gap: space[2] },
  found: { gap: space[1], alignItems: 'flex-start' },
});
