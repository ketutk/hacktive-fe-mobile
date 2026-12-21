import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAuthStore } from '../src/stores/auth.store';
import { useDevMenu } from '../src/dev/DevMenu';
import { useAccounts, useNotifications } from '../src/hooks/queries';
import { useScreenRefresh } from '../src/hooks/useScreenRefresh';
import { biometricGate } from '../src/services/biometric-gate';
import { SCREEN_PADDING, palette, radius, shadow } from '../src/theme';
import { Banner, Dialog, EmptyState, Icon, SectionHeader, Skeleton, Text, useToast } from '../src/ui';
import { FeatureGrid, FloatingAction, type FeatureGridItem } from '../src/ui/molecules';
import { AccountCarousel, BiometricOnboardingSheet, HomeHeader, SubsyncPromoCard, type HomeTab } from '../src/ui/organisms';
import { ScreenTemplate, SurfacePanel } from '../src/ui/templates';
import { errorMessage } from '../src/utils/errors';

const FEATURES: FeatureGridItem[] = [
  { key: 'transfer', icon: 'send', label: 'Transfer', color: palette.teal300 },
  { key: 'tapcash', icon: 'tapcash', label: 'Tapcash', color: palette.orange500 },
  { key: 'bayar', icon: 'file', label: 'Bayar & Beli', color: palette.blue300 },
  { key: 'tln', icon: 'globe', label: 'Transfer Luar Negeri', color: palette.teal300 },
  { key: 'tunai', icon: 'phone', label: 'Mobile Tunai', color: palette.teal300 },
  { key: 'va', icon: 'card', label: 'Virtual Account', color: palette.teal300 },
  { key: 'subsync', icon: 'subsync', label: 'SubSync', color: palette.lime200, badge: 'Baru' },
  { key: 'all', icon: 'grid', label: 'Lihat Semua', color: palette.white, outlined: true },
];

/**
 * M-02 Beranda wondr (tab Transaksi) · Figma 2-4 (M02-1 … M02-6).
 * Container: sesi pengguna, data rekening & notifikasi, dialog keluar. Tata letak: ScreenTemplate + SurfacePanel.
 */
export default function HomeScreen() {
  const router = useRouter();
  const toast = useToast();
  const devMenu = useDevMenu();
  const user = useAuthStore((s) => s.user);
  const appLockEnabled = useAuthStore((s) => s.appLockEnabled);
  const lock = useAuthStore((s) => s.lock);
  const logout = useAuthStore((s) => s.logout);
  const [tab, setTab] = useState<HomeTab>('transaksi');
  const [confirmLogout, setConfirmLogout] = useState(false);
  const accounts = useAccounts();
  const unreadQ = useNotifications({ isRead: false, limit: 1 });
  const unread = unreadQ.data?.unreadCount ?? 0;
  const refreshControl = useScreenRefresh([accounts, unreadQ]);
  const soon = (what: string) => toast.show(`${what} belum tersedia di demo SubSync`, 'info');

  function signOut() {
    setConfirmLogout(false);
    if (appLockEnabled) lock();
    else void logout();
  }

  function openFeature(key: string) {
    if (key === 'subsync') router.push('/subsync');
    else soon(FEATURES.find((f) => f.key === key)?.label ?? 'Fitur');
  }

  return (
    <ScreenTemplate
      sensitive
      padded={false}
      gap={0}
      contentInset={false}
      contentStyle={styles.content}
      background={palette.gray50}
      refreshControl={refreshControl}
      floating={
        <FloatingAction align="center" elevated={false}>
          <Pressable accessibilityRole="button" accessibilityLabel="QRIS" onPress={() => soon('QRIS')} style={({ pressed }) => [styles.qris, pressed && styles.pressed]}>
            <Icon name="scan" size={20} color={palette.white} />
            <Text variant="title" color={palette.white}>
              QRIS
            </Text>
          </Pressable>
        </FloatingAction>
      }
    >
      <HomeHeader
        name={user?.fullName ?? ''}
        unread={unread > 0}
        tab={tab}
        onTabChange={setTab}
        onLogout={() => setConfirmLogout(true)}
        onNotifications={() => router.push('/subsync/notifications')}
        onReceipts={() => router.push('/subsync/history')}
        onHelp={() => router.push('/help')}
        onLogoLongPress={devMenu.open}
      />

      <SurfacePanel>
        {tab !== 'transaksi' ? (
          <EmptyState icon="sparkles" title="Segera hadir" message="Demo ini fokus pada tab Transaksi dan SubSync." actionLabel="Ke tab Transaksi" onAction={() => setTab('transaksi')} />
        ) : (
          <>
            {/* M02-3 Rekening */}
            <View style={styles.padded}>
              <SectionHeader title="Rekening transaksi kamu" actionLabel="Lihat semua" onAction={() => soon('Daftar rekening')} />
            </View>
            <View style={styles.accounts}>
              {accounts.isLoading ? (
                <View style={[styles.padded, styles.row]}>
                  <Skeleton width={84} height={150} rounded={radius.card} />
                  <Skeleton width={234} height={150} rounded={radius.card} />
                </View>
              ) : accounts.isError && !accounts.data ? (
                <View style={styles.padded}>
                  <Banner tone="danger" title="Rekening gagal dimuat" message={errorMessage(accounts.error)} actionLabel="Coba lagi" onAction={() => void accounts.refetch()} />
                </View>
              ) : (
                <AccountCarousel accounts={accounts.data ?? []} onPortfolio={() => soon('Portfolio')} />
              )}
            </View>

            {/* M02-4 Fitur */}
            <View style={[styles.padded, styles.features]}>
              <SectionHeader title="Fitur pilihan kamu" actionLabel="Atur" onAction={() => soon('Atur fitur')} />
              <FeatureGrid items={FEATURES} onPress={openFeature} />
            </View>

            {/* M02-5 Promo SubSync */}
            <View style={[styles.padded, styles.promo]}>
              <SubsyncPromoCard onPress={() => router.push('/subsync')} />
            </View>
          </>
        )}
      </SurfacePanel>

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
    </ScreenTemplate>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1 },
  padded: { paddingHorizontal: SCREEN_PADDING },
  row: { flexDirection: 'row', gap: 12 },
  accounts: { marginTop: 12 },
  features: { marginTop: 24, gap: 16 },
  promo: { marginTop: 8 },
  qris: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: palette.brandInk, borderRadius: radius.pill, paddingHorizontal: 24, height: 52, ...shadow.fab },
  pressed: { opacity: 0.85 },
});
