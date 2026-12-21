import { Decimal } from 'decimal.js';
import { useUpdateMandateStatus } from '../../../hooks/queries';
import { Dialog } from '../../Overlays';
import { useToast } from '../../Toast';
import { errorMessage } from '../../../utils/errors';
import { formatRp } from '../../../utils/money';
import { formatDate } from '../../../utils/date';

export interface PauseTarget {
  mandateId: number;
  name: string;
  /** Nominal pokok per bulan (untuk teks "Kamu hemat …"). */
  amount: string;
  /** Tanggal debet berikutnya `YYYY-MM-DD`. */
  nextDue: string;
}

/** Dialog konfirmasi Jeda (Design System, tanpa Figma) + toast hemat (M09-7). Dipakai Ringkasan, Kalender, Detail. */
export function PauseMandateDialog({ target, onClose, onDone }: { target: PauseTarget | null; onClose: () => void; onDone?: () => void }) {
  const toast = useToast();
  const update = useUpdateMandateStatus();

  async function confirm() {
    if (!target || update.isPending) return;
    try {
      await update.mutateAsync({ mandateId: target.mandateId, status: 'PAUSED' });
      toast.show(`${target.name} dijeda. Kamu hemat ${formatRp(new Decimal(target.amount))}/bulan.`, 'success');
      onClose();
      onDone?.();
    } catch (e) {
      toast.show(errorMessage(e), 'error');
    }
  }

  return (
    <Dialog
      visible={!!target}
      title={target ? `Jeda ${target.name}?` : ''}
      message={target ? `Tidak ada debet mulai ${formatDate(target.nextDue, { withYear: false })} sampai kamu melanjutkannya.` : undefined}
      onClose={onClose}
      layout="row"
      actions={[
        { label: 'Batal', variant: 'outline', onPress: onClose },
        { label: update.isPending ? 'Menjeda…' : 'Ya, Jeda', variant: 'dark', onPress: () => void confirm() },
      ]}
    />
  );
}
