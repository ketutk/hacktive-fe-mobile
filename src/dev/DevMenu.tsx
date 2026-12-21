/**
 * Menu dev (M01-8), hanya di mode mock. Dibuka dengan tekan lama logo wondr (M-01 / M-02).
 * Satu-satunya tempat UI boleh menyentuh `src/mocks/*` langsung.
 */
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, useReducer, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { isMock } from '../data';
import { useStore } from 'zustand';
import { SCENARIO_LABELS, mockStore, resetMock, setScenario, type ScenarioKey } from '../mocks/store';
import { useAuthStore } from '../stores/auth.store';
import { palette, radius } from '../theme';
import { BottomSheet, Button, Text, Toggle, useToast } from '../ui';
import { getNow, hasNowOverride, setNowOverride } from '../utils/clock';
import { formatDate } from '../utils/date';
import { errorMessage } from '../utils/errors';

export const DEV_MENU_ENABLED = isMock('subscriptions');

const PERSONAS = [
  { email: 'dimas.aditya@gmail.com', name: 'Dimas Aditya', hint: 'Spotify & Netflix · H-3' },
  { email: 'ratna.sari@gmail.com', name: 'Ratna Sari', hint: 'PLN Pascabayar · H-2' },
];
const DEMO_PASSWORD = 'Password123!';

type Extra = { key: string; label: string; onPress: () => void };
interface DevMenuApi {
  open: () => void;
  /** Layar/fitur lain menambah aksi (mis. simulasi push M-13 di Batch D). */
  registerAction: (a: Extra) => () => void;
}

const Ctx = createContext<DevMenuApi>({ open: () => {}, registerAction: () => () => {} });
export const useDevMenu = () => useContext(Ctx);

export function DevMenuProvider({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(false);
  const [extras, setExtras] = useState<Extra[]>([]);
  const registerAction = useCallback((a: Extra) => {
    setExtras((xs) => [...xs.filter((x) => x.key !== a.key), a]);
    return () => setExtras((xs) => xs.filter((x) => x.key !== a.key));
  }, []);
  const api = useMemo<DevMenuApi>(() => ({ open: () => DEV_MENU_ENABLED && setVisible(true), registerAction }), [registerAction]);
  return (
    <Ctx.Provider value={api}>
      {children}
      {DEV_MENU_ENABLED ? <DevMenuSheet visible={visible} onClose={() => setVisible(false)} extras={extras} /> : null}
    </Ctx.Provider>
  );
}

function DevMenuSheet({ visible, onClose, extras }: { visible: boolean; onClose: () => void; extras: Extra[] }) {
  const user = useAuthStore((s) => s.user);
  const login = useAuthStore((s) => s.login);
  const logout = useAuthStore((s) => s.logout);
  const qc = useQueryClient();
  const toast = useToast();
  const scenarios = useStore(mockStore, (s) => s.scenarios);
  // Jam override (utils/clock) tidak ada di store → cukup paksa render ulang judul "Hari ini".
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = () => {
    rerender();
    void qc.invalidateQueries();
  };

  async function switchPersona(email: string) {
    setBusy(email);
    try {
      if (user) await logout();
      await login(email, DEMO_PASSWORD);
      onClose();
    } catch (e) {
      toast.show(errorMessage(e), 'error');
    } finally {
      setBusy(null);
    }
  }

  function shiftDay(delta: number) {
    const d = getNow();
    d.setDate(d.getDate() + delta);
    setNowOverride(d);
    refresh();
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Menu dev · mode mock">
      <ScrollView style={{ maxHeight: 560 }} contentContainerStyle={{ gap: 20, paddingBottom: 8 }} showsVerticalScrollIndicator={false}>
        <Section title="Persona">
          {PERSONAS.map((p) => (
            <Button
              key={p.email}
              label={`${p.name} · ${p.hint}`}
              variant={user?.email === p.email ? 'lime' : 'outline'}
              size="M"
              loading={busy === p.email}
              onPress={() => void switchPersona(p.email)}
            />
          ))}
        </Section>

        <Section title={`Hari ini: ${formatDate(getNow(), { long: true, withYear: true })}${hasNowOverride() ? ' (diubah)' : ''}`}>
          <View style={styles.row}>
            <Button label="−1 hari" size="S" variant="outline" fullWidth={false} onPress={() => shiftDay(-1)} />
            <Button label="+1 hari" size="S" variant="outline" fullWidth={false} onPress={() => shiftDay(1)} />
            <Button label="+7 hari" size="S" variant="outline" fullWidth={false} onPress={() => shiftDay(7)} />
            <Button
              label="Asli"
              size="S"
              variant="textLink"
              fullWidth={false}
              onPress={() => {
                setNowOverride(null);
                refresh();
              }}
            />
          </View>
        </Section>

        <Section title="Skenario">
          {(Object.keys(SCENARIO_LABELS) as ScenarioKey[]).map((k) => (
            <View key={k} style={styles.scenario}>
              <View style={{ flex: 1 }}>
                <Text variant="label">{SCENARIO_LABELS[k].label}</Text>
                <Text variant="caption" color={palette.gray600}>
                  {SCENARIO_LABELS[k].hint}
                </Text>
              </View>
              <Toggle value={scenarios[k]} label={SCENARIO_LABELS[k].label} onValueChange={(v) => setScenario(k, v)} />
            </View>
          ))}
        </Section>

        {extras.length ? (
          <Section title="Simulasi">
            {extras.map((x) => (
              <Button
                key={x.key}
                label={x.label}
                size="M"
                variant="outline"
                onPress={() => {
                  onClose();
                  x.onPress();
                }}
              />
            ))}
          </Section>
        ) : null}

        <Button
          label="Reset data mock"
          variant="textDanger"
          onPress={() => {
            resetMock();
            setNowOverride(null);
            refresh();
            toast.show('Data mock direset', 'info');
          }}
        />
      </ScrollView>
    </BottomSheet>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Text variant="overline" color={palette.gray600}>
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  scenario: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: palette.gray25 },
});
