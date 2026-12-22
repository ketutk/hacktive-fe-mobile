import type { MandateDTO } from '../../../api/subscriptions.api';
import { Button } from '../../atoms/Button';
import { StickyActionBar } from '../../molecules/StickyActionBar';
import { palette } from '../../../theme';

export interface MandateActionBarProps {
  status: MandateDTO['status'];
  /** Debet gagal karena saldo kurang: satu CTA top up. */
  lowFunds: boolean;
  resumePending?: boolean;
  onReRegister: () => void;
  onTopUp: () => void;
  onResume: () => void;
  onPause: () => void;
  onCancel: () => void;
}

/**
 * Organism · kontrol per status di dasar Detail Langganan (slot `footer` ScreenTemplate).
 * TERMINATED → Daftar Ulang · gagal saldo kurang → Top Up · PAUSED → Lanjutkan + Hentikan · ACTIVE → Jeda + Hentikan.
 */
export function MandateActionBar({ status, lowFunds, resumePending, onReRegister, onTopUp, onResume, onPause, onCancel }: MandateActionBarProps) {
  if (status === 'TERMINATED') {
    return (
      <StickyActionBar background={palette.white} divider elevated>
        <Button label="Daftar Ulang" size="L" onPress={onReRegister} />
      </StickyActionBar>
    );
  }
  if (lowFunds) {
    return (
      <StickyActionBar background={palette.white} divider elevated>
        <Button label="Top Up / Pindah Saldo Sekarang" icon="wallet" size="L" onPress={onTopUp} />
      </StickyActionBar>
    );
  }
  return (
    <StickyActionBar background={palette.white} divider elevated direction="row">
      {status === 'PAUSED' ? (
        <Button label="Lanjutkan" size="L" style={{ flex: 1 }} loading={resumePending} onPress={onResume} />
      ) : (
        <Button label="Jeda" variant="outline" size="L" style={{ flex: 1 }} onPress={onPause} />
      )}
      <Button label="Hentikan Jadwal" variant="danger" size="L" style={{ flex: 1.4 }} onPress={onCancel} />
    </StickyActionBar>
  );
}
