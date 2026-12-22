import { palette } from '../../../theme';
import { Button } from '../../atoms/Button';
import { StickyActionBar } from '../../molecules/StickyActionBar';

export type ActivationPhase = 'input' | 'result' | 'error';

export interface ActivationActionBarProps {
  phase: ActivationPhase;
  /** Jenis kegagalan saat `phase === 'error'`. */
  failureKind?: 'timeout' | 'duplicate';
  canCheck: boolean;
  checking: boolean;
  canContinue: boolean;
  savingReminder: boolean;
  onCheck: () => void;
  onContinue: () => void;
  onRetry: () => void;
  onSaveReminder: () => void;
  onViewExisting: () => void;
  onBackToCatalog: () => void;
}

/**
 * Organism · CTA dasar layar aktivasi, mengikuti fase:
 * input → Cek Tagihan · result → Lanjut Verifikasi · timeout → Coba ulang / Pengingat manual · duplikat → Lihat / Kembali.
 */
export function ActivationActionBar(p: ActivationActionBarProps) {
  return (
    <StickyActionBar background={palette.white} divider elevated gap={12}>
      {p.phase === 'input' ? (
        <Button label="Cek Tagihan" icon="search" size="L" disabled={!p.canCheck} loading={p.checking} onPress={p.onCheck} />
      ) : p.phase === 'result' ? (
        <Button label="Lanjut Verifikasi" size="L" disabled={!p.canContinue} onPress={p.onContinue} />
      ) : p.failureKind === 'timeout' ? (
        <>
          <Button label="Coba Hubungkan Ulang" icon="refresh" size="L" loading={p.checking} onPress={p.onRetry} />
          <Button label="Simpan Sebagai Pengingat Manual" icon="bellPlus" variant="outline" size="L" loading={p.savingReminder} onPress={p.onSaveReminder} />
        </>
      ) : (
        <>
          <Button label="Lihat Langganan" size="L" onPress={p.onViewExisting} />
          <Button label="Kembali ke Katalog" variant="outline" size="L" onPress={p.onBackToCatalog} />
        </>
      )}
    </StickyActionBar>
  );
}
