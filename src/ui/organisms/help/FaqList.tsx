import { useState } from 'react';
import { StyleSheet } from 'react-native';
import type { FaqEntry } from '../../../features/content/types';
import { Card } from '../../atoms/Card';
import { FaqItem } from '../../molecules/help/FaqItem';

export interface FaqListProps {
  /** FAQ yang sudah lolos validasi dan terurut (bawaan atau dari Firestore). */
  items: FaqEntry[];
}

/**
 * Organism · daftar FAQ Pusat Bantuan dalam satu kartu. Mengelola keadaan buka-tutup tiap item;
 * beberapa jawaban boleh terbuka bersamaan. Isi berganti (bawaan → Firestore) tidak menutup item yang
 * id-nya masih ada.
 */
export function FaqList({ items }: FaqListProps) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <Card style={styles.card}>
      {items.map((f, i) => (
        <FaqItem key={f.id} question={f.question} answer={f.answer} expanded={open.has(f.id)} onToggle={() => toggle(f.id)} divider={i < items.length - 1} />
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  /** Baris di dalam kartu sudah punya padding vertikal sendiri. */
  card: { paddingVertical: 0 },
});
