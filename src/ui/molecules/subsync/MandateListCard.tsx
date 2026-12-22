import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';
import { palette } from '../../../theme';
import { Card } from '../../atoms/Card';
import { Text } from '../../atoms/Text';
import { MandateRow } from './MandateRow';

/** Satu baris di kartu: semua props `MandateRow` kecuali `divider`/`onPress`, yang diatur kartu. */
export type MandateRowItem = Omit<ComponentProps<typeof MandateRow>, 'divider' | 'onPress'> & {
  key: string | number;
  mandateId: number;
};

export interface MandateListCardProps {
  rows: MandateRowItem[];
  onPress: (mandateId: number) => void;
  /** Label kecil di atas baris (mis. tanggal terpilih di kalender). */
  title?: string;
  /** Teks bila `rows` kosong. Tanpa ini kartu kosong tidak dirender. */
  emptyText?: string;
}

/**
 * Molecule · kartu berisi baris-baris `MandateRow` dengan garis pemisah.
 * Pola ini sebelumnya ditulis ulang di dashboard (2×) dan kalender (2×).
 */
export function MandateListCard({ rows, onPress, title, emptyText }: MandateListCardProps) {
  if (!rows.length && !emptyText) return null;
  return (
    <Card elevated style={title ? undefined : styles.tight}>
      {title ? (
        <Text variant="label" color={palette.gray600} style={styles.title}>
          {title}
        </Text>
      ) : null}
      {rows.length === 0 ? (
        <Text variant="body" color={palette.gray600} style={styles.empty}>
          {emptyText}
        </Text>
      ) : (
        rows.map(({ key, mandateId, ...row }, idx) => <MandateRow key={key} {...row} divider={idx < rows.length - 1} onPress={() => onPress(mandateId)} />)
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  tight: { paddingVertical: 4 },
  title: { marginBottom: 4 },
  empty: { paddingVertical: 12 },
});
