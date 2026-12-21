import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAuthStore } from '../../../src/stores/auth.store';
import { usePreferences, useUpdatePreferences } from '../../../src/hooks/queries';
import { useScreenRefresh } from '../../../src/hooks/useScreenRefresh';
import { palette, space } from '../../../src/theme';
import { Button, Card, Text, useToast } from '../../../src/ui';
import { ReminderPicker, SettingToggleRow, SkeletonRows, StickyActionBar } from '../../../src/ui/molecules';
import { AppBar, QueryContent } from '../../../src/ui/organisms';
import { ScreenTemplate } from '../../../src/ui/templates';
import { errorMessage } from '../../../src/utils/errors';
import { fromReminderChoice, toReminderChoice, type ReminderChoice } from '../../../src/utils/reminder';

/**
 * M-10 Pengaturan Notifikasi · Figma 3-1478 (M10-1, M10-2, M10-4). Pengingat hanya global (Q6).
 * Toggle "jarang dipakai" dihapus 9 Des 2026 (BE-05 dibatalkan); toggle "E-receipt setelah debet"
 * dihapus 16 Des 2026 atas kesepakatan dengan tim BE (BE-04 dibatalkan).
 *
 * State: `prefs` (server, React Query) + draf lokal `reminder`/`hike`; `dirty` = draf ≠ server.
 */
export default function SettingsScreen() {
  const router = useRouter();
  const toast = useToast();
  const user = useAuthStore((s) => s.user);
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
    <ScreenTemplate
      edges={['top']}
      refreshControl={refreshControl}
      header={<AppBar title="Pengaturan Notifikasi" back={() => router.replace('/home')} />}
      footer={
        <StickyActionBar>
          <Button label="Simpan" size="L" disabled={!dirty} loading={save.isPending} onPress={() => void onSave()} />
        </StickyActionBar>
      }
    >
      <QueryContent query={prefs} errorTitle="Pengaturan belum bisa dimuat" skeleton={<SkeletonRows variant="blocks" heights={[140, 220]} />}>
        {() => (
          <>
            <Card elevated style={styles.reminderCard}>
              <View>
                <Text variant="title">Pengingat default</Text>
                <Text variant="caption" color={palette.gray600}>
                  Berlaku untuk semua produk. Dikirim pukul 05.00 WIB.
                </Text>
              </View>
              <ReminderPicker value={reminder} onChange={setReminder} />
            </Card>
            <Card elevated style={styles.toggleCard}>
              <SettingToggleRow title="Peringatan kenaikan tarif" description="Beri tahu jika nominal naik > 20%" value={hike} onValueChange={setHike} />
            </Card>
          </>
        )}
      </QueryContent>
    </ScreenTemplate>
  );
}

const styles = StyleSheet.create({
  reminderCard: { padding: space[4], gap: space[3] },
  // Card bawaan padding 16; baris toggle punya padding vertikal sendiri.
  toggleCard: { paddingHorizontal: space[4] },
});
