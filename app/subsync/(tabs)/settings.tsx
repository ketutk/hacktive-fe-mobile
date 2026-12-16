import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../../src/context/AuthContext';
import { usePreferences, useUpdatePreferences } from '../../../src/hooks/queries';
import { useScreenRefresh } from '../../../src/hooks/useScreenRefresh';
import { SCREEN_PADDING, palette, radius } from '../../../src/theme';
import { AppBar, Button, Card, ErrorBanner, ReminderPicker, Skeleton, Text, Toggle, useToast } from '../../../src/ui';
import { errorMessage } from '../../../src/utils/errors';
import { fromReminderChoice, toReminderChoice, type ReminderChoice } from '../../../src/utils/reminder';

/**
 * M-10 Pengaturan Notifikasi · Figma 3-1478 (M10-1, M10-2, M10-4). Pengingat hanya global (Q6).
 * Toggle "jarang dipakai" dihapus 9 Des 2026 (BE-05 dibatalkan); toggle "E-receipt setelah debet"
 * dihapus 16 Des 2026 atas kesepakatan dengan tim BE (BE-04 dibatalkan).
 */
export default function SettingsScreen() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const prefs = usePreferences();
  const save = useUpdatePreferences();

  const server = useMemo(() => (prefs.data ? { reminder: toReminderChoice(prefs.data.daysBefore, prefs.data.isEnabled), hike: prefs.data.alertOnPriceHike } : null), [prefs.data]);
  const [reminder, setReminder] = useState<ReminderChoice>('3');
  const [hike, setHike] = useState(true);

  // Form mengikuti nilai server terbaru (refetch saat fokus, I-E) selama pengguna belum mengubahnya;
  // perubahan yang belum disimpan tidak ditimpa refetch latar.
  const lastServer = useRef<{ reminder: ReminderChoice; hike: boolean } | null>(null);
  useEffect(() => {
    if (!server) return;
    const prev = lastServer.current;
    lastServer.current = server;
    if (!prev || reminder === prev.reminder) setReminder(server.reminder);
    if (!prev || hike === prev.hike) setHike(server.hike);
    // Hanya bereaksi pada data server baru, bukan pada setiap ketukan pengguna.
  }, [server]);
  const refreshControl = useScreenRefresh([prefs]);

  const dirty = !!server && (reminder !== server.reminder || hike !== server.hike);

  async function onSave() {
    if (!user || !prefs.data) return;
    try {
      await save.mutateAsync({ ...fromReminderChoice(reminder, prefs.data.daysBefore), alertOnPriceHike: hike });
      toast.show('Preferensi disimpan');
    } catch (e) {
      toast.show(errorMessage(e), 'error');
    }
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppBar title="Pengaturan Notifikasi" back={() => router.replace('/home')} />
      <ScrollView refreshControl={refreshControl} contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING, paddingBottom: 24, gap: 16 }}>
        {prefs.isError ? (
          <ErrorBanner title="Pengaturan belum bisa dimuat" error={prefs.error} onRetry={() => void prefs.refetch()} />
        ) : prefs.isLoading ? (
          <>
            <Skeleton height={140} rounded={radius.card} />
            <Skeleton height={220} rounded={radius.card} />
          </>
        ) : (
          <>
            <Card elevated style={{ padding: 16, gap: 12 }}>
              <View>
                <Text variant="title">Pengingat default</Text>
                <Text variant="caption" color={palette.gray600}>
                  Berlaku untuk semua produk. Dikirim pukul 05.00 WIB.
                </Text>
              </View>
              <ReminderPicker value={reminder} onChange={setReminder} />
            </Card>

            <Card elevated style={{ paddingHorizontal: 16 }}>
              <Row title="Peringatan kenaikan tarif" sub="Beri tahu jika nominal naik > 20%" value={hike} onChange={setHike} last />
            </Card>
          </>
        )}
      </ScrollView>
      <View style={styles.footer}>
        <Button label="Simpan" size="L" disabled={!dirty} loading={save.isPending} onPress={() => void onSave()} />
      </View>
    </View>
  );
}

function Row({ title, sub, value, onChange, last }: { title: string; sub: string; value: boolean; onChange: (v: boolean) => void; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.divider]}>
      <View style={{ flex: 1 }}>
        <Text variant="title">{title}</Text>
        <Text variant="caption" color={palette.gray600}>
          {sub}
        </Text>
      </View>
      <Toggle value={value} onValueChange={onChange} label={title} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.gray25 },
  row: { minHeight: 70, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  divider: { borderBottomWidth: 1, borderBottomColor: palette.gray200 },
  footer: { paddingHorizontal: SCREEN_PADDING, paddingVertical: 12, backgroundColor: palette.gray25 },
});
