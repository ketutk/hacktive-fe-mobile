import { Decimal } from 'decimal.js';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CancelMandateSheet, type CancelTarget } from '../../src/ui/organisms/subsync/CancelMandateSheet';
import { PauseMandateDialog, type PauseTarget } from '../../src/ui/organisms/subsync/PauseMandateDialog';
import { maskAccount } from '../../src/features/subsync/derive';
import { failureLabel, isInsufficient, mandateNumberOf, txChip, txDateTime } from '../../src/features/subsync/history';
import { useAcknowledgePriceHike, useAccounts, useMandateDetail, usePreferences, useUpdateMandateStatus } from '../../src/hooks/queries';
import { useLowFunds } from '../../src/hooks/useLowFunds';
import { useScreenRefresh } from '../../src/hooks/useScreenRefresh';
import { SCREEN_PADDING, palette, radius, shadow, statusTones } from '../../src/theme';
import { AppBar, BillerLogo, BottomSheet, Button, Card, ErrorBanner, Icon, ListItem, Skeleton, StatusChip, Text, useToast, type IconName } from '../../src/ui';
import { getNow } from '../../src/utils/clock';
import { MONTHS_ID_SHORT, diffDays, formatDate, nextDueDate, parseMonthKey, toDateKey, toWib } from '../../src/utils/date';
import { errorMessage } from '../../src/utils/errors';
import { formatAccountType } from '../../src/utils/format';
import { formatPercent, formatRp } from '../../src/utils/money';
import { reminderLabel, toReminderChoice } from '../../src/utils/reminder';

const STATUS_CHIP = { ACTIVE: { label: 'Aktif', tone: 'success' }, PAUSED: { label: 'Dijeda', tone: 'neutral' }, TERMINATED: { label: 'Dihentikan', tone: 'danger' } } as const;

/** "1,79jt" / "350rb" */
function compactRp(amount: string): string {
  const n = new Decimal(amount);
  if (n.gte(1_000_000)) return `${n.div(1_000_000).toDecimalPlaces(2).toString().replace('.', ',')}jt`;
  return `${n.div(1000).round().toString()}rb`;
}

/** M-09 Detail Langganan · Figma 17-16452, M-16 saldo tidak cukup 17-18536, M-19 hentikan 17-16586. */
export default function MandateDetailScreen() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { mandateId } = useLocalSearchParams<{ mandateId: string }>();
  const id = Number(mandateId);
  const detail = useMandateDetail(id);
  const accounts = useAccounts();
  const prefs = usePreferences();
  // I-C: status debet bisa berubah di BE (batch 05.15, retry oleh Ops) saat layar ini terbuka.
  const refreshControl = useScreenRefresh([detail, accounts]);
  const update = useUpdateMandateStatus();
  const ack = useAcknowledgePriceHike();
  const lowAlerts = useLowFunds();

  const [pause, setPause] = useState<PauseTarget | null>(null);
  const [cancel, setCancel] = useState<CancelTarget | null>(null);
  const [menu, setMenu] = useState(false);

  const m = detail.data;
  const now = getNow();

  if (detail.isLoading) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <AppBar title="Detail Langganan" back />
        <View style={{ padding: SCREEN_PADDING, gap: 16 }}>
          <Skeleton height={190} rounded={radius.card} />
          <Skeleton height={70} rounded={radius.alert} />
          <Skeleton height={280} rounded={radius.card} />
        </View>
      </View>
    );
  }
  if (detail.isError || !m) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <AppBar title="Detail Langganan" back />
        <View style={{ padding: SCREEN_PADDING }}>
          <ErrorBanner title="Detail belum bisa dimuat" error={detail.error} onRetry={() => void detail.refetch()} />
        </View>
      </View>
    );
  }

  const hike = m.priceHike?.detected ? m.priceHike : null;
  const amount = hike ? hike.currentAmount : m.lastDetectedAmount;
  const total = new Decimal(amount).plus(m.bniFee);
  const nextDue = nextDueDate(m.billingCycleDay, now);
  const brand = m.billerName.split(' ')[0];
  const status = STATUS_CHIP[m.status];
  const active = m.status === 'ACTIVE';

  // M-16: transaksi terakhir gagal / menunggu percobaan ulang.
  const last = m.recentTransactions[0];
  // Hanya kegagalan pada siklus berjalan: belum ada tanggal tagih baru sejak transaksi gagal itu.
  const failing =
    active &&
    !!last &&
    (last.status === 'FAILED' || last.status === 'RETRY_QUEUE') &&
    diffDays(toDateKey(toWib(now)), nextDueDate(m.billingCycleDay, new Date(new Date(last.executedAt).getTime() + 86_400_000))) > 0;
  const balance = accounts.data?.find((a) => a.accountId === m.accountId)?.balance;
  const shortfall = failing && balance !== undefined ? Decimal.max(0, total.minus(balance)) : new Decimal(0);
  const lowFunds = failing && last && isInsufficient(last) && shortfall.gt(0);
  // BR-09: hanya RETRY_QUEUE yang dicoba ulang: otomatis tiap pagi 05.30 WIB (cron BE 17 Des, #14), maks. 3 kali; Admin Ops tetap bisa memicu manual. BR-07: saldo kurang tidak dicoba ulang.
  const queued = failing && last?.status === 'RETRY_QUEUE';
  // PRD §5.3 / User-Flow B4: pengingat saldo kurang sebelum debet (7 hari ke depan), di luar alur gagal M-16.
  const upcomingLow = active && !failing ? lowAlerts.find((a) => a.mandateId === m.mandateId) : undefined;
  const topUp = () => toast.show('Top up tersedia di menu utama wondr. Fitur ini belum terhubung di versi demo.', 'info');

  const reminder = prefs.data ? toReminderChoice(prefs.data.daysBefore, prefs.data.isEnabled) : null;
  const history = m.amountHistory ?? [];
  const showChart = history.length >= 2 && (m.billingNature === 'DYNAMIC' || new Set(history.map((h) => h.amount)).size > 1);
  const maxAmount = Math.max(...history.map((h) => Number(h.amount)), 1);

  const pauseTarget: PauseTarget = { mandateId: m.mandateId, name: m.billerName, amount, nextDue };
  const cancelTarget: CancelTarget = { mandateId: m.mandateId, name: m.billerName, brand, amount, nextDue };
  const number = mandateNumberOf(m);

  const resume = async () => {
    try {
      await update.mutateAsync({ mandateId: m.mandateId, status: 'ACTIVE' });
      toast.show(`${m.billerName} dilanjutkan.`);
    } catch (e) {
      toast.show(errorMessage(e), 'error');
    }
  };
  const keepHike = async () => {
    try {
      await ack.mutateAsync(m.mandateId);
      toast.show('Tarif baru disetujui. Autodebet tetap berjalan.');
    } catch (e) {
      toast.show(errorMessage(e), 'error');
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <AppBar title="Detail Langganan" back actions={[{ icon: 'more', label: 'Menu lainnya', onPress: () => setMenu(true) }]} />
      <ScrollView refreshControl={refreshControl} contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING, paddingBottom: 120, gap: 16 }}>
        {/* Header */}
        {failing ? (
          <Card elevated style={{ padding: 16, gap: 14 }}>
            <View style={styles.row}>
              <BillerLogo category={m.category} billerCode={m.billerCode} size={56} />
              <View style={{ flex: 1 }}>
                <Text variant="title" numberOfLines={1}>
                  {m.billerName}
                </Text>
                <Text variant="caption" color={palette.gray600}>
                  Jatuh tempo {formatDate(last.executedAt)}
                </Text>
              </View>
            </View>
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <Text variant="h1" style={{ fontVariant: ['tabular-nums'] }}>
                {formatRp(total)}
              </Text>
              <StatusChip label={queued ? 'Dicoba ulang' : lowFunds ? 'Saldo kurang' : 'Gagal bayar'} tone={queued ? 'warning' : 'danger'} />
            </View>
          </Card>
        ) : (
          <Card elevated style={{ padding: 20, alignItems: 'center', gap: 8 }}>
            <BillerLogo category={m.category} billerCode={m.billerCode} size={64} />
            <Text variant="title" style={{ marginTop: 4 }}>
              {m.billerName}
            </Text>
            <StatusChip label={status.label} tone={status.tone} style={{ alignSelf: 'center' }} />
            {m.billingNature === 'DYNAMIC' && Number(amount) === 0 ? (
              // KNOWN-ISSUES #15: BE belum menyimpan nominal inquiry untuk mandat DYNAMIC baru.
              <Text variant="h3" style={{ marginTop: 4 }}>
                Menunggu tagihan
              </Text>
            ) : (
              <Text variant="display" style={{ marginTop: 4 }}>
                {m.billingNature === 'DYNAMIC' ? '±' : ''}
                {formatRp(amount)}
              </Text>
            )}
            <Text variant="caption" color={palette.gray600} align="center">
              Didebet tiap tgl {m.billingCycleDay}
              {active ? ` · berikutnya ${formatDate(nextDue)}` : ''}
            </Text>
          </Card>
        )}

        {/* Alert kontekstual */}
        {failing ? (
          <>
            {queued ? (
              <Notice tone="warning" icon="clock" title="Menunggu percobaan ulang">
                Pembayaran ini masuk antrean dan dicoba ulang otomatis setiap pagi pukul 05.30 WIB, maksimal 3 kali. Hasilnya kami kabari lewat notifikasi.
              </Notice>
            ) : null}
            <Notice tone="danger" icon="alertCircle" title={lowFunds ? 'Saldo tidak mencukupi' : queued ? 'Pembayaran tertunda' : 'Autodebet gagal'}>
              {lowFunds
                ? `Autodebet bulan ini dibatalkan agar saldo tidak minus dan tidak dicoba ulang otomatis. Tidak ada dana yang terpotong. Isi saldo sebelum ${formatDate(nextDue)} agar debet berikutnya berhasil.`
                : queued
                  ? 'Biller sedang bermasalah sehingga debet belum berhasil. Tidak ada dana yang terpotong.'
                  : `${failureLabel(last!)}. Debet bulan ini tidak dicoba ulang otomatis, dan tidak ada dana yang terpotong.`}
            </Notice>
            {lowFunds && balance !== undefined ? (
              <Card elevated style={{ padding: 16, gap: 8 }}>
                <KV k={`Saldo ${formatAccountType(m.account.accountType).replace(/^BNI /, '')} ${maskAccount(m.account.accountNumber)}`} v={formatRp(balance)} small />
                <KV k={`Tagihan ${m.billerName}`} v={formatRp(total)} small />
                <View style={styles.bar}>
                  <View style={[styles.barFill, { width: `${Math.min(100, new Decimal(balance).div(total).times(100).toNumber())}%` }]} />
                </View>
                <View style={styles.sep} />
                <View style={styles.rowBetween}>
                  <Text variant="title">Kekurangan</Text>
                  <Text variant="title" color={palette.dangerStrong}>
                    {formatRp(shortfall)}
                  </Text>
                </View>
              </Card>
            ) : null}
          </>
        ) : (
          <>
            {upcomingLow ? (
              <Notice tone="danger" icon="wallet" title={`Saldo kurang ${formatRp(upcomingLow.shortfall)}`} action={{ label: 'Top up / Transfer', onPress: topUp }}>
                {`Debet ${formatDate(upcomingLow.dueDate)} sebesar ${formatRp(upcomingLow.total)} belum tertutup saldo ${maskAccount(m.account.accountNumber)}. Bila tetap kurang di hari debet, autodebet dibatalkan dan tidak dicoba ulang otomatis.`}
              </Notice>
            ) : null}
            {hike ? (
              <Notice tone="warning" icon="trendUp" title={`Tarif naik ${formatPercent(hike.increasePercent)}`} action={{ label: ack.isPending ? 'Menyimpan…' : 'Tetap Lanjutkan', onPress: () => void keepHike() }}>
                {formatRp(hike.previousAmount)} → {formatRp(hike.currentAmount)} mulai debet berikutnya. Setujui atau jeda dulu.
              </Notice>
            ) : null}
            {m.status === 'PAUSED' ? (
              <Notice tone="neutral" icon="clock" title="Autodebet dijeda">
                Tidak ada debet sampai kamu melanjutkannya.
              </Notice>
            ) : null}
            {m.status === 'TERMINATED' ? (
              <Notice tone="danger" icon="calendarX" title="Autodebet dihentikan">
                Jadwal ini sudah dihentikan permanen. Untuk mengaktifkan lagi, daftar ulang dengan verifikasi biometrik.
              </Notice>
            ) : null}
          </>
        )}

        {/* Info list */}
        <Card elevated style={{ paddingHorizontal: 16 }}>
          <InfoRow k="ID pelanggan" v={m.customerRefNumber} />
          <InfoRow k="Rekening sumber" v={`${formatAccountType(m.account.accountType).replace(/^BNI /, '')} ${maskAccount(m.account.accountNumber)}`} />
          <InfoRow k="Pengingat" v={reminder ? reminderLabel(reminder) : '…'} onPress={() => router.push('/subsync/settings')} />
          <InfoRow k="Peringatan tarif naik" v={prefs.data ? (prefs.data.alertOnPriceHike ? 'Aktif' : 'Nonaktif') : '…'} onPress={() => router.push('/subsync/settings')} />
          <InfoRow k="Mandat terverifikasi" v={m.isBiometricVerified ? `Biometrik · ${formatDate(m.createdAt)}` : 'Belum'} color={m.isBiometricVerified ? statusTones.success.fg : undefined} />
          <InfoRow k="No. mandat" v={number} last />
        </Card>

        {/* Grafik mini */}
        {showChart ? (
          <View style={{ gap: 12 }}>
            <Text variant="title">Riwayat nominal</Text>
            <Card elevated style={styles.chart}>
              {history.map((h) => {
                const { month } = parseMonthKey(h.month);
                return (
                  <View key={h.month} style={styles.barCol}>
                    <Text variant="caption" color={palette.gray600} style={{ fontSize: 10 }}>
                      {compactRp(h.amount)}
                    </Text>
                    <View style={[styles.barV, { height: Math.max(8, (Number(h.amount) / maxAmount) * 80) }]} />
                    <Text variant="caption" color={palette.gray600}>
                      {MONTHS_ID_SHORT[month - 1]}
                    </Text>
                  </View>
                );
              })}
            </Card>
          </View>
        ) : null}

        {/* Riwayat pembayaran */}
        <View style={{ gap: 12 }}>
          <View style={styles.rowBetween}>
            <Text variant="title">{failing ? 'Status pendebetan' : 'Riwayat pembayaran'}</Text>
            {m.recentTransactions.length > 0 ? (
              <Pressable accessibilityRole="button" hitSlop={14} onPress={() => router.push({ pathname: '/subsync/history', params: { mandateId: String(m.mandateId) } })}>
                <Text variant="label" color={statusTones.warning.fg}>
                  Lihat semua
                </Text>
              </Pressable>
            ) : null}
          </View>
          {m.recentTransactions.length === 0 ? (
            <Card style={{ padding: 16 }}>
              <Text variant="bodySm" color={palette.gray600}>
                Belum ada pembayaran.{active ? ` Debet pertama ${formatDate(nextDue)}.` : ''}
              </Text>
            </Card>
          ) : failing && last ? (
            <Card elevated style={{ padding: 16, gap: 16 }}>
              <TimelineRow dot={palette.dangerStrong} title="Autodebet gagal" sub={`${txDateTime(last.executedAt)}${last.failureReason || last.failureCode ? ` · ${failureLabel(last)}` : ''}`} />
              {queued ? <TimelineRow dot={palette.gray300} title="Menunggu percobaan ulang" sub="Dicoba ulang otomatis pukul 05.30 WIB · hasilnya dikabari lewat notifikasi" /> : null}
            </Card>
          ) : (
            <Card elevated style={{ paddingHorizontal: 16 }}>
              {m.recentTransactions.slice(0, 3).map((t, i, arr) => {
                const chip = txChip(t);
                return (
                  <ListItem
                    key={t.transactionId}
                    divider={i < arr.length - 1}
                    title={formatDate(t.executedAt)}
                    subtitle={`${formatAccountType(m.account.accountType).replace(/^BNI /, '')} ${maskAccount(m.account.accountNumber)}`}
                    right={
                      <Text variant="title" style={{ fontVariant: ['tabular-nums'] }}>
                        {formatRp(t.totalDebited)}
                      </Text>
                    }
                    rightSub={<StatusChip label={chip.label} tone={chip.tone} />}
                    onPress={() => router.push({ pathname: '/subsync/receipt/[txId]', params: { txId: String(t.transactionId) } })}
                  />
                );
              })}
            </Card>
          )}
          {failing && last ? (
            <Button label="Lihat struk" variant="outline" size="M" onPress={() => router.push({ pathname: '/subsync/receipt/[txId]', params: { txId: String(last.transactionId) } })} />
          ) : null}
        </View>
      </ScrollView>

      {/* Kontrol per status */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
        {m.status === 'TERMINATED' ? (
          <Button label="Daftar Ulang" size="L" onPress={() => router.push({ pathname: '/subsync/activate/[billerId]', params: { billerId: String(m.billerId), ref: m.customerRefNumber } })} />
        ) : lowFunds ? (
          <View style={{ gap: 12 }}>
            <Button label="Top Up / Pindah Saldo Sekarang" icon="wallet" size="L" onPress={topUp} />
          </View>
        ) : (
          <View style={styles.footerRow}>
            {m.status === 'PAUSED' ? (
              <Button label="Lanjutkan" size="L" style={{ flex: 1 }} loading={update.isPending} onPress={() => void resume()} />
            ) : (
              <Button label="Jeda" variant="outline" size="L" style={{ flex: 1 }} onPress={() => setPause(pauseTarget)} />
            )}
            <Button label="Hentikan Jadwal" variant="danger" size="L" style={{ flex: 1.4 }} onPress={() => setCancel(cancelTarget)} />
          </View>
        )}
      </View>

      <PauseMandateDialog target={pause} onClose={() => setPause(null)} />
      <CancelMandateSheet target={cancel} onClose={() => setCancel(null)} />

      <BottomSheet visible={menu} onClose={() => setMenu(false)}>
        <View>
          <ListItem title="Lihat riwayat pembayaran" left={<Icon name="receipt" />} chevron divider onPress={() => { setMenu(false); router.push({ pathname: '/subsync/history', params: { mandateId: String(m.mandateId) } }); }} />
          {m.status === 'ACTIVE' ? <ListItem title="Jeda langganan" left={<Icon name="clock" />} chevron divider onPress={() => { setMenu(false); setPause(pauseTarget); }} /> : null}
          {m.status === 'PAUSED' ? <ListItem title="Lanjutkan langganan" left={<Icon name="repeat" />} chevron divider onPress={() => { setMenu(false); void resume(); }} /> : null}
          {m.status !== 'TERMINATED' ? <ListItem title="Hentikan jadwal" left={<Icon name="calendarX" color={palette.dangerStrong} />} chevron divider={false} onPress={() => { setMenu(false); setCancel(cancelTarget); }} /> : null}
        </View>
      </BottomSheet>
    </View>
  );
}

const NOTICE = {
  warning: { bg: palette.warningBg, fg: '#8A5300', icon: palette.warning },
  danger: { bg: palette.dangerBg, fg: palette.dangerStrong, icon: palette.danger },
  neutral: { bg: palette.gray50, fg: palette.gray800, icon: palette.gray600 },
} as const;

function Notice({ tone, icon, title, children, action }: { tone: keyof typeof NOTICE; icon: IconName; title: string; children: React.ReactNode; action?: { label: string; onPress: () => void } }) {
  const t = NOTICE[tone];
  return (
    <View style={[styles.notice, { backgroundColor: t.bg }]}>
      <Icon name={icon} size={22} color={t.icon} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="title" color={t.fg}>
          {title}
        </Text>
        <Text variant="bodySm" color={t.fg}>
          {children}
        </Text>
        {action ? <Button label={action.label} size="S" variant="dark" fullWidth={false} onPress={action.onPress} style={{ marginTop: 8, alignSelf: 'flex-start' }} /> : null}
      </View>
    </View>
  );
}

function InfoRow({ k, v, onPress, last, color }: { k: string; v: string; onPress?: () => void; last?: boolean; color?: string }) {
  const body = (
    <View style={[styles.info, !last && styles.infoDivider]}>
      <Text variant="bodySm" color={palette.gray600}>
        {k}
      </Text>
      <View style={styles.row}>
        <Text variant="bodySm" color={color} style={{ fontFamily: 'PlusJakartaSans_700Bold', flexShrink: 1, textAlign: 'right' }} numberOfLines={1}>
          {v}
        </Text>
        {onPress ? <Icon name="next" size={16} color={palette.gray500} /> : null}
      </View>
    </View>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={`${k}: ${v}`} onPress={onPress}>
      {body}
    </Pressable>
  ) : (
    body
  );
}

function KV({ k, v, small }: { k: string; v: string; small?: boolean }) {
  return (
    <View style={styles.rowBetween}>
      <Text variant={small ? 'caption' : 'bodySm'} color={palette.gray600} style={{ flex: 1 }} numberOfLines={1}>
        {k}
      </Text>
      <Text variant="bodySm" style={{ fontFamily: 'PlusJakartaSans_700Bold', fontVariant: ['tabular-nums'] }}>
        {v}
      </Text>
    </View>
  );
}

function TimelineRow({ dot, title, sub }: { dot: string; title: string; sub: string }) {
  return (
    <View style={styles.row}>
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <View style={{ flex: 1 }}>
        <Text variant="title">{title}</Text>
        <Text variant="caption" color={palette.gray600}>
          {sub}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.gray25 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  notice: { borderRadius: radius.alert, padding: 14, flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  info: { minHeight: 46, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  infoDivider: { borderBottomWidth: 1, borderBottomColor: palette.gray200 },
  sep: { height: 1, backgroundColor: palette.gray200, marginVertical: 4 },
  bar: { height: 8, borderRadius: 4, backgroundColor: palette.gray50, overflow: 'hidden', marginTop: 4 },
  barFill: { height: 8, borderRadius: 4, backgroundColor: palette.dangerStrong },
  chart: { padding: 16, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8, minHeight: 140 },
  barCol: { flex: 1, alignItems: 'center', gap: 6, justifyContent: 'flex-end' },
  barV: { width: '70%', maxWidth: 28, borderRadius: 6, backgroundColor: palette.teal500 },
  dot: { width: 14, height: 14, borderRadius: 7 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: SCREEN_PADDING, paddingTop: 12, backgroundColor: palette.white, borderTopWidth: 1, borderTopColor: palette.gray200, ...shadow.xs },
  footerRow: { flexDirection: 'row', gap: 12 },
});
