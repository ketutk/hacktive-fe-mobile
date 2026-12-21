import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { maskAccount } from '../../src/features/subsync/derive';
import { mandateNumberOf } from '../../src/features/subsync/history';
import { deriveMandateDetail } from '../../src/features/subsync/mandate-detail';
import { useAcknowledgePriceHike, useAccounts, useMandateDetail, usePreferences, useUpdateMandateStatus } from '../../src/hooks/queries';
import { useLowFunds } from '../../src/hooks/useLowFunds';
import { useScreenRefresh } from '../../src/hooks/useScreenRefresh';
import { palette, statusTones } from '../../src/theme';
import { AppBar, BottomSheet, Card, Icon, ListItem, useToast } from '../../src/ui';
import { KeyValueRow } from '../../src/ui/molecules/KeyValueRow';
import { SkeletonRows } from '../../src/ui/molecules/SkeletonRows';
import { AmountHistoryChart } from '../../src/ui/molecules/subsync/AmountHistoryChart';
import { MandateSummaryCard } from '../../src/ui/molecules/subsync/MandateSummaryCard';
import { QueryStateView, queryPhase } from '../../src/ui/organisms/QueryContent';
import { CancelMandateSheet, type CancelTarget } from '../../src/ui/organisms/subsync/CancelMandateSheet';
import { MandateActionBar } from '../../src/ui/organisms/subsync/MandateActionBar';
import { MandateNotices } from '../../src/ui/organisms/subsync/MandateNotices';
import { PauseMandateDialog, type PauseTarget } from '../../src/ui/organisms/subsync/PauseMandateDialog';
import { PaymentHistorySection } from '../../src/ui/organisms/subsync/PaymentHistorySection';
import { ScreenTemplate } from '../../src/ui/templates';
import { getNow } from '../../src/utils/clock';
import { formatDate } from '../../src/utils/date';
import { errorMessage } from '../../src/utils/errors';
import { formatAccountType } from '../../src/utils/format';
import { formatRp } from '../../src/utils/money';
import { reminderLabel, toReminderChoice } from '../../src/utils/reminder';

const STATUS_CHIP = { ACTIVE: { label: 'Aktif', tone: 'success' }, PAUSED: { label: 'Dijeda', tone: 'neutral' }, TERMINATED: { label: 'Dihentikan', tone: 'danger' } } as const;

/**
 * M-09 Detail Langganan · Figma 17-16452, M-16 saldo tidak cukup 17-18536, M-19 hentikan 17-16586.
 * Container: query, mutasi, navigasi, dan keadaan dialog. Turunan status ada di `deriveMandateDetail`,
 * tampilan di molecule/organism `subsync/*`, kerangka di ScreenTemplate (footer = MandateActionBar).
 */
export default function MandateDetailScreen() {
  const router = useRouter();
  const toast = useToast();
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

  const header = (actions?: boolean) => (
    <AppBar title="Detail Langganan" back actions={actions ? [{ icon: 'more', label: 'Menu lainnya', onPress: () => setMenu(true) }] : undefined} />
  );

  // ID dari tautan bukan angka → query nonaktif dan tidak pernah memuat; tampilkan error, bukan skeleton.
  const validId = Number.isFinite(id);
  const phase = validId ? queryPhase(detail) : 'error';
  const m = detail.data;
  if (phase !== 'ready' || !m) {
    return (
      <ScreenTemplate header={header()}>
        <QueryStateView
          phase={phase === 'ready' ? 'loading' : phase}
          error={detail.error}
          errorTitle="Detail belum bisa dimuat"
          errorFallback={validId ? undefined : 'Tautan langganan tidak valid. Buka dari daftar langganan.'}
          onRetry={validId ? () => void detail.refetch() : undefined}
          skeleton={<SkeletonRows variant="blocks" heights={[190, 70, 280]} />}
        />
      </ScreenTemplate>
    );
  }

  const s = deriveMandateDetail(m, getNow(), (accId) => accounts.data?.find((a) => a.accountId === accId)?.balance, lowAlerts);
  const status = STATUS_CHIP[m.status];
  const accountLabel = `${formatAccountType(m.account.accountType).replace(/^BNI /, '')} ${maskAccount(m.account.accountNumber)}`;
  const reminder = prefs.data ? toReminderChoice(prefs.data.daysBefore, prefs.data.isEnabled) : null;
  const pauseTarget: PauseTarget = { mandateId: m.mandateId, name: m.billerName, amount: s.amount, nextDue: s.nextDue };
  const cancelTarget: CancelTarget = { mandateId: m.mandateId, name: m.billerName, brand: s.brand, amount: s.amount, nextDue: s.nextDue };

  const topUp = () => toast.show('Top up tersedia di menu utama wondr. Fitur ini belum terhubung di versi demo.', 'info');
  const openHistory = () => router.push({ pathname: '/subsync/history', params: { mandateId: String(m.mandateId) } });
  const openReceipt = (txId: number) => router.push({ pathname: '/subsync/receipt/[txId]', params: { txId: String(txId) } });
  const openSettings = () => router.push('/subsync/settings');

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
    <ScreenTemplate
      sensitive
      header={header(true)}
      refreshControl={refreshControl}
      footerBackground={palette.white}
      footer={
        <MandateActionBar
          status={m.status}
          lowFunds={s.lowFunds}
          resumePending={update.isPending}
          onReRegister={() => router.push({ pathname: '/subsync/activate/[billerId]', params: { billerId: String(m.billerId), ref: m.customerRefNumber } })}
          onTopUp={topUp}
          onResume={() => void resume()}
          onPause={() => setPause(pauseTarget)}
          onCancel={() => setCancel(cancelTarget)}
        />
      }
    >
      {s.failing && s.last ? (
        <MandateSummaryCard
          kind="failing"
          category={m.category}
          billerCode={m.billerCode}
          name={m.billerName}
          dueText={`Jatuh tempo ${formatDate(s.last.executedAt)}`}
          total={formatRp(s.total)}
          chip={{ label: s.queued ? 'Dicoba ulang' : s.lowFunds ? 'Saldo kurang' : 'Gagal bayar', tone: s.queued ? 'warning' : 'danger' }}
        />
      ) : (
        <MandateSummaryCard
          kind="normal"
          category={m.category}
          billerCode={m.billerCode}
          name={m.billerName}
          chip={status}
          amount={m.billingNature === 'DYNAMIC' && Number(s.amount) === 0 ? null : `${m.billingNature === 'DYNAMIC' ? '±' : ''}${formatRp(s.amount)}`}
          cycleText={`Didebet tiap tgl ${m.billingCycleDay}${s.active ? ` · berikutnya ${formatDate(s.nextDue)}` : ''}`}
        />
      )}

      <MandateNotices mandate={m} state={s} onTopUp={topUp} onKeepHike={() => void keepHike()} keepHikePending={ack.isPending} />

      <Card elevated style={{ paddingHorizontal: 16 }}>
        <KeyValueRow variant="list" divider label="ID pelanggan" value={m.customerRefNumber} />
        <KeyValueRow variant="list" divider label="Rekening sumber" value={accountLabel} />
        <KeyValueRow variant="list" divider label="Pengingat" value={reminder ? reminderLabel(reminder) : '…'} onPress={openSettings} />
        <KeyValueRow variant="list" divider label="Peringatan tarif naik" value={prefs.data ? (prefs.data.alertOnPriceHike ? 'Aktif' : 'Nonaktif') : '…'} onPress={openSettings} />
        <KeyValueRow
          variant="list"
          divider
          label="Mandat terverifikasi"
          value={m.isBiometricVerified ? `Biometrik · ${formatDate(m.createdAt)}` : 'Belum'}
          valueColor={m.isBiometricVerified ? statusTones.success.fg : undefined}
        />
        <KeyValueRow variant="list" label="No. mandat" value={mandateNumberOf(m)} />
      </Card>

      {s.showChart ? <AmountHistoryChart points={m.amountHistory ?? []} /> : null}

      <PaymentHistorySection
        transactions={m.recentTransactions}
        failing={s.failing}
        queued={s.queued}
        accountLabel={accountLabel}
        firstDebitText={s.active ? `Debet pertama ${formatDate(s.nextDue)}.` : undefined}
        onSeeAll={openHistory}
        onOpenReceipt={openReceipt}
      />

      <PauseMandateDialog target={pause} onClose={() => setPause(null)} />
      <CancelMandateSheet target={cancel} onClose={() => setCancel(null)} />

      <BottomSheet visible={menu} onClose={() => setMenu(false)}>
        <View>
          <ListItem title="Lihat riwayat pembayaran" left={<Icon name="receipt" />} chevron divider onPress={() => { setMenu(false); openHistory(); }} />
          {m.status === 'ACTIVE' ? <ListItem title="Jeda langganan" left={<Icon name="clock" />} chevron divider onPress={() => { setMenu(false); setPause(pauseTarget); }} /> : null}
          {m.status === 'PAUSED' ? <ListItem title="Lanjutkan langganan" left={<Icon name="repeat" />} chevron divider onPress={() => { setMenu(false); void resume(); }} /> : null}
          {m.status !== 'TERMINATED' ? <ListItem title="Hentikan jadwal" left={<Icon name="calendarX" color={palette.dangerStrong} />} chevron divider={false} onPress={() => { setMenu(false); setCancel(cancelTarget); }} /> : null}
        </View>
      </BottomSheet>
    </ScreenTemplate>
  );
}
