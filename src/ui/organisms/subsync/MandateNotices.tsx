import { Decimal } from 'decimal.js';
import type { MandateDetailDTO } from '../../../api/subscriptions.api';
import { maskAccount } from '../../../features/subsync/derive';
import { failureLabel } from '../../../features/subsync/history';
import type { MandateDetailState } from '../../../features/subsync/mandate-detail';
import { formatDate } from '../../../utils/date';
import { formatAccountType } from '../../../utils/format';
import { formatPercent, formatRp } from '../../../utils/money';
import { NoticeCard } from '../../molecules/NoticeCard';
import { ShortfallCard } from '../../molecules/subsync/ShortfallCard';

export interface MandateNoticesProps {
  mandate: MandateDetailDTO;
  state: MandateDetailState;
  /** Top up / transfer (belum terhubung di demo: layar menampilkan toast). */
  onTopUp: () => void;
  /** Setujui tarif baru (POST acknowledge). */
  onKeepHike: () => void;
  keepHikePending?: boolean;
}

/**
 * Organism · deret pemberitahuan kontekstual Detail Langganan.
 * Alur gagal (M-16): antre ulang → penjelasan gagal → kartu kekurangan saldo.
 * Alur normal: saldo kurang menjelang debet → tarif naik → dijeda → dihentikan.
 * Tidak memanggil API sendiri; aksi diteruskan ke layar lewat callback.
 */
export function MandateNotices({ mandate: m, state: s, onTopUp, onKeepHike, keepHikePending }: MandateNoticesProps) {
  if (s.failing && s.last) {
    const last = s.last;
    return (
      <>
        {s.queued ? (
          <NoticeCard tone="warning" icon="clock" title="Menunggu percobaan ulang">
            Pembayaran ini masuk antrean dan dicoba ulang otomatis setiap pagi pukul 05.30 WIB, maksimal 3 kali. Hasilnya kami kabari lewat notifikasi.
          </NoticeCard>
        ) : null}
        <NoticeCard tone="danger" icon="alertCircle" title={s.lowFunds ? 'Saldo tidak mencukupi' : s.queued ? 'Pembayaran tertunda' : 'Autodebet gagal'}>
          {s.lowFunds
            ? `Autodebet bulan ini dibatalkan agar saldo tidak minus dan tidak dicoba ulang otomatis. Tidak ada dana yang terpotong. Isi saldo sebelum ${formatDate(s.nextDue)} agar debet berikutnya berhasil.`
            : s.queued
              ? 'Biller sedang bermasalah sehingga debet belum berhasil. Tidak ada dana yang terpotong.'
              : `${failureLabel(last)}. Debet bulan ini tidak dicoba ulang otomatis, dan tidak ada dana yang terpotong.`}
        </NoticeCard>
        {s.lowFunds && s.balance !== undefined ? (
          <ShortfallCard
            balanceLabel={`Saldo ${formatAccountType(m.account.accountType).replace(/^BNI /, '')} ${maskAccount(m.account.accountNumber)}`}
            balance={formatRp(s.balance)}
            billLabel={`Tagihan ${m.billerName}`}
            bill={formatRp(s.total)}
            shortfall={formatRp(s.shortfall)}
            coveredPercent={s.total.isZero() ? 100 : new Decimal(s.balance).div(s.total).times(100).toNumber()}
          />
        ) : null}
      </>
    );
  }
  return (
    <>
      {s.upcomingLow ? (
        <NoticeCard tone="danger" icon="wallet" title={`Saldo kurang ${formatRp(s.upcomingLow.shortfall)}`} action={{ label: 'Top up / Transfer', onPress: onTopUp }}>
          {`Debet ${formatDate(s.upcomingLow.dueDate)} sebesar ${formatRp(s.upcomingLow.total)} belum tertutup saldo ${maskAccount(m.account.accountNumber)}. Bila tetap kurang di hari debet, autodebet dibatalkan dan tidak dicoba ulang otomatis.`}
        </NoticeCard>
      ) : null}
      {s.hike ? (
        <NoticeCard tone="warning" icon="trendUp" title={`Tarif naik ${formatPercent(s.hike.increasePercent)}`} action={{ label: keepHikePending ? 'Menyimpan…' : 'Tetap Lanjutkan', onPress: onKeepHike }}>
          {formatRp(s.hike.previousAmount)} → {formatRp(s.hike.currentAmount)} mulai debet berikutnya. Setujui atau jeda dulu.
        </NoticeCard>
      ) : null}
      {m.status === 'PAUSED' ? (
        <NoticeCard tone="neutral" icon="clock" title="Autodebet dijeda">
          Tidak ada debet sampai kamu melanjutkannya.
        </NoticeCard>
      ) : null}
      {m.status === 'TERMINATED' ? (
        <NoticeCard tone="danger" icon="calendarX" title="Autodebet dihentikan">
          Jadwal ini sudah dihentikan permanen. Untuk mengaktifkan lagi, daftar ulang dengan verifikasi biometrik.
        </NoticeCard>
      ) : null}
    </>
  );
}
