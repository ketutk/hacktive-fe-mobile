import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../../src/context/AuthContext';
import { usePreferences, useUpdatePreferences } from '../../../src/hooks/queries';
import { tokenStorage } from '../../../src/services/token-storage';
import { SCREEN_PADDING, palette, radius } from '../../../src/theme';
import { AppBar, Button, Card, ErrorBanner, ReminderPicker, Skeleton, Text, Toggle, useToast } from '../../../src/ui';
import { errorMessage } from '../../../src/utils/errors';
import { fromReminderChoice, toReminderChoice, type ReminderChoice } from '../../../src/utils/reminder';

/**
 * be-spec/BE-04.md: toggle "jarang dipakai" & "e-receipt" dikirim ke BE. Selama respons BE belum memuatnya
 * (BE lama), nilainya disimpan lokal per pengguna sebagai cadangan.
 */
const keyOf = (userId: number, name: 'inactivity' | 'ereceipt') => `pref_${name}_${userId}`;

/** M-10 Pengaturan Notifikasi · Figma 3-1478 (M10-1, M10-2, M10-4). Pengingat hanya global (Q6). */
export default function SettingsScreen() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const prefs = usePreferences();
  const save = useUpdatePreferences();

  const server = useMemo(() => (prefs.data ? { reminder: toReminderChoice(prefs.data.daysBefore, prefs.data.isEnabled), hike: prefs.data.alertOnPriceHike } : null), [prefs.data]);
  /** BE sudah menyimpan kedua toggle (BE-04 selesai) → tidak perlu cadangan lokal. */
  const serverToggles = typeof prefs.data?.alertOnInactivity === 'boolean' && typeof prefs.data?.sendEReceipt === 'boolean';
  const [saved, setSaved] = useState({ inactivity: true, ereceipt: true });
  const [reminder, setReminder] = useState<ReminderChoice>('3');
  const [hike, setHike] = useState(true);
  const [inactivity, setInactivity] = useState(true);
  const [ereceipt, setEreceipt] = useState(true);

  // Cadangan lokal dibaca sekali setelah preferensi termuat (refetch latar tidak boleh menimpa perubahan yang belum disimpan).
  const hasPrefs = !!prefs.data;
  useEffect(() => {
    if (!user || !hasPrefs || serverToggles) return;
    void (async () => {
      const [a, b] = await Promise.all([tokenStorage.getPref(keyOf(user.userId, 'inactivity')), tokenStorage.getPref(keyOf(user.userId, 'ereceipt'))]);
      const next = { inactivity: a !== '0', ereceipt: b !== '0' };
      setSaved(next);
      setInactivity(next.inactivity);
      setEreceipt(next.ereceipt);
    })();
  }, [user, hasPrefs, serverToggles]);

  // Isi form dari server sekali saja (dan setelah simpan); refetch latar tidak boleh menimpa perubahan yang belum disimpan.
  const hydrated = useRef(false);
  useEffect(() => {
    if (server && !hydrated.current) {
      hydrated.current = true;
      setReminder(server.reminder);
      setHike(server.hike);
      if (serverToggles) {
        const next = { inactivity: prefs.data!.alertOnInactivity!, ereceipt: prefs.data!.sendEReceipt! };
        setSaved(next);
        setInactivity(next.inactivity);
        setEreceipt(next.ereceipt);
      }
    }
  }, [server, serverToggles, prefs.data]);

  const dirty = !!server && (reminder !== server.reminder || hike !== server.hike || inactivity !== saved.inactivity || ereceipt !== saved.ereceipt);

  async function onSave() {
    if (!user || !prefs.data) return;
    try {
      const res = await save.mutateAsync({ ...fromReminderChoice(reminder, prefs.data.daysBefore), alertOnPriceHike: hike, alertOnInactivity: inactivity, sendEReceipt: ereceipt });
      const stored = typeof res.alertOnInactivity === 'boolean' && typeof res.sendEReceipt === 'boolean';
      if (!stored) {
        await Promise.all([tokenStorage.setPref(keyOf(user.userId, 'inactivity'), inactivity ? '1' : '0'), tokenStorage.setPref(keyOf(user.userId, 'ereceipt'), ereceipt ? '1' : '0')]);
      }
      setSaved({ inactivity: res.alertOnInactivity ?? inactivity, ereceipt: res.sendEReceipt ?? ereceipt });
      toast.show('Preferensi disimpan');
    } catch (e) {
      toast.show(errorMessage(e), 'error');
    }
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppBar title="Pengaturan Notifikasi" back={() => router.replace('/home')} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING, paddingBottom: 24, gap: 16 }}>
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
              <Row title="Peringatan kenaikan tarif" sub="Beri tahu jika nominal naik > 20%" value={hike} onChange={setHike} />
              <Row title="Langganan jarang dipakai" sub="Tidak dipakai ≥ 45 hari" value={inactivity} onChange={setInactivity} />
              <Row title="E-receipt setelah debet" sub="Struk dikirim ke notifikasi" value={ereceipt} onChange={setEreceipt} last />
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
