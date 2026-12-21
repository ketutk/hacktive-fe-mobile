import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../src/context/AuthContext';
import { useDevMenu } from '../src/dev/DevMenu';
import { BiometricOnboardingSheet } from '../src/ui/organisms/auth/BiometricOnboardingSheet';
import { AccountCarousel } from '../src/ui/organisms/home/AccountCarousel';
import { SubsyncPromoCard } from '../src/ui/organisms/home/SubsyncPromoCard';
import { useAccounts, useNotifications } from '../src/hooks/queries';
import { useScreenRefresh } from '../src/hooks/useScreenRefresh';
import { biometricGate } from '../src/services/biometric-gate';
import { SCREEN_PADDING, palette, radius, shadow } from '../src/theme';
import {
  Banner,
  Button,
  Dialog,
  EmptyState,
  Icon,
  SectionHeader,
  SegmentedTabs,
  Skeleton,
  Text,
  Tile,
  WondrLogo,
  useToast,
  type IconName,
} from '../src/ui';
import { errorMessage } from '../src/utils/errors';
import { firstName, initials } from '../src/utils/format';

type HomeTab = 'insights' | 'transaksi' | 'growth';

const FEATURES: Array<{ key: string; icon: IconName; label: string; color: string; badge?: string; outlined?: boolean }> = [
  { key: 'transfer', icon: 'send', label: 'Transfer', color: palette.teal300 },
  { key: 'tapcash', icon: 'tapcash', label: 'Tapcash', color: palette.orange500 },
  { key: 'bayar', icon: 'file', label: 'Bayar & Beli', color: palette.blue300 },
  { key: 'tln', icon: 'globe', label: 'Transfer Luar Negeri', color: palette.teal300 },
  { key: 'tunai', icon: 'phone', label: 'Mobile Tunai', color: palette.teal300 },
  { key: 'va', icon: 'card', label: 'Virtual Account', color: palette.teal300 },
  { key: 'subsync', icon: 'subsync', label: 'SubSync', color: palette.lime200, badge: 'Baru' },
  { key: 'all', icon: 'grid', label: 'Lihat Semua', color: palette.white, outlined: true },
];

/** M-02 Beranda wondr (tab Transaksi) · Figma 2-4 (M02-1 … M02-6). */
export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const devMenu = useDevMenu();
  const { user, appLockEnabled, lock, logout } = useAuth();
  const [tab, setTab] = useState<HomeTab>('transaksi');
  const [confirmLogout, setConfirmLogout] = useState(false);
  const accounts = useAccounts();
  const unreadQ = useNotifications({ isRead: false, limit: 1 });
  const unread = unreadQ.data?.unreadCount ?? 0;
  const refreshControl = useScreenRefresh([accounts, unreadQ]);
  const soon = (what: string) => toast.show(`${what} belum tersedia di demo SubSync`, 'info');
  const name = user?.fullName ?? '';

  function signOut() {
    setConfirmLogout(false);
    if (appLockEnabled) lock();
    else void logout();
  }

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView refreshControl={refreshControl} contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
        {/* M02-1 Header */}
        <View style={styles.header}>
          <View style={styles.rowBetween}>
            <Pressable onLongPress={devMenu.open} delayLongPress={600} accessibilityHint="Tekan lama untuk menu dev (mode demo)">
              <WondrLogo />
            </Pressable>
            <Button label="Keluar" icon="logout" variant="outline" size="S" fullWidth={false} onPress={() => setConfirmLogout(true)} />
          </View>
          <View style={[styles.rowBetween, { marginTop: 18 }]}>
            <View style={styles.greet}>
              <View style={styles.avatar}>
                <Text variant="label" color={palette.teal700}>
                  {initials(name)}
                </Text>
              </View>
              <Text variant="h3" numberOfLines={1} style={{ flexShrink: 1 }}>
                Hai, {firstName(name)}!
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 16 }}>
              <HeaderAction icon="bell" label="Notifikasi" dot={unread > 0} onPress={() => router.push('/subsync/notifications')} />
              <HeaderAction icon="receipt" label="Bukti Transaksi" onPress={() => router.push('/subsync/history')} />
            </View>
          </View>
          {/* M02-2 */}
          <View style={{ marginTop: 18 }}>
            <SegmentedTabs<HomeTab>
              value={tab}
              onChange={setTab}
              options={[
                { value: 'insights', label: 'Insights' },
                { value: 'transaksi', label: 'Transaksi' },
                { value: 'growth', label: 'Growth' },
              ]}
            />
          </View>
        </View>

        <View style={[styles.panel, { paddingBottom: insets.bottom + 110 }]}>
          {tab !== 'transaksi' ? (
            <EmptyState icon="sparkles" title="Segera hadir" message="Demo ini fokus pada tab Transaksi dan SubSync." actionLabel="Ke tab Transaksi" onAction={() => setTab('transaksi')} />
          ) : (
            <>
              {/* M02-3 Rekening */}
              <View style={styles.padded}>
                <SectionHeader title="Rekening transaksi kamu" actionLabel="Lihat semua" onAction={() => soon('Daftar rekening')} />
              </View>
              <View style={{ marginTop: 12 }}>
                {accounts.isLoading ? (
                  <View style={[styles.padded, { flexDirection: 'row', gap: 12 }]}>
                    <Skeleton width={84} height={150} rounded={radius.card} />
                    <Skeleton width={234} height={150} rounded={radius.card} />
                  </View>
                ) : accounts.isError ? (
                  <View style={styles.padded}>
                    <Banner tone="danger" title="Rekening gagal dimuat" message={errorMessage(accounts.error)} actionLabel="Coba lagi" onAction={() => void accounts.refetch()} />
                  </View>
                ) : (
                  <AccountCarousel accounts={accounts.data ?? []} onPortfolio={() => soon('Portfolio')} />
                )}
              </View>

              {/* M02-4 Fitur */}
              <View style={[styles.padded, { marginTop: 24 }]}>
                <SectionHeader title="Fitur pilihan kamu" actionLabel="Atur" onAction={() => soon('Atur fitur')} />
                <View style={styles.grid}>
                  {FEATURES.map((f) => (
                    <View key={f.key} style={styles.gridCell}>
                      <Tile
                        icon={f.icon}
                        label={f.label}
                        color={f.color}
                        badge={f.badge}
                        outlined={f.outlined}
                        onPress={() => (f.key === 'subsync' ? router.push('/subsync') : soon(f.label))}
                      />
                    </View>
                  ))}
                </View>
              </View>

              {/* M02-5 Promo SubSync */}
              <View style={[styles.padded, { marginTop: 8 }]}>
                <SubsyncPromoCard onPress={() => router.push('/subsync')} />
              </View>
            </>
          )}
        </View>
      </ScrollView>

      {/* FAB QRIS */}
      <View style={[styles.fabWrap, { bottom: insets.bottom + 16 }]} pointerEvents="box-none">
        <Pressable accessibilityRole="button" accessibilityLabel="QRIS" onPress={() => soon('QRIS')} style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85 }]}>
          <Icon name="scan" size={20} color={palette.white} />
          <Text variant="title" color={palette.white}>
            QRIS
          </Text>
        </Pressable>
      </View>

      {/* M02-6 */}
      <Dialog
        visible={confirmLogout}
        title="Keluar dari wondr?"
        message={appLockEnabled ? `Masuk lagi cukup dengan ${biometricGate.label()}.` : 'Kamu perlu masuk lagi dengan email dan password.'}
        onClose={() => setConfirmLogout(false)}
        actions={[
          { label: 'Keluar', variant: 'danger', onPress: signOut },
          { label: 'Batal', variant: 'outline', onPress: () => setConfirmLogout(false) },
        ]}
      />
      <BiometricOnboardingSheet />
    </SafeAreaView>
  );
}

function HeaderAction({ icon, label, dot, onPress }: { icon: IconName; label: string; dot?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={dot ? `${label}, ada yang belum dibaca` : label} onPress={onPress} style={styles.headerAction} hitSlop={6}>
      <View>
        <Icon name={icon} size={24} />
        {dot ? <View style={styles.dot} /> : null}
      </View>
      <Text variant="caption" style={{ fontSize: 11 }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.gray50 },
  header: { paddingHorizontal: SCREEN_PADDING, paddingTop: 12, paddingBottom: 16 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  greet: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: palette.teal100, alignItems: 'center', justifyContent: 'center' },
  headerAction: { alignItems: 'center', gap: 4, minWidth: 44 },
  dot: { position: 'absolute', top: -1, right: -2, width: 9, height: 9, borderRadius: 5, backgroundColor: palette.brandOrange, borderWidth: 1.5, borderColor: palette.gray50 },
  panel: { backgroundColor: palette.white, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, paddingTop: 24, flexGrow: 1 },
  padded: { paddingHorizontal: SCREEN_PADDING },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 16, rowGap: 18 },
  gridCell: { width: '25%', alignItems: 'center' },
  fabWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  fab: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: palette.brandInk, borderRadius: radius.pill, paddingHorizontal: 24, height: 52, ...shadow.fab },
});
