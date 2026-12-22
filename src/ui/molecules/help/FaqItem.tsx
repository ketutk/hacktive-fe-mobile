import { Pressable, StyleSheet, View } from 'react-native';
import { palette, space } from '../../../theme';
import { Icon } from '../../atoms/Icon';
import { Text } from '../../atoms/Text';

export interface FaqItemProps {
  question: string;
  answer: string;
  expanded: boolean;
  onToggle: () => void;
  /** Garis pemisah di bawah item (bukan item terakhir). */
  divider?: boolean;
}

/**
 * Molecule · satu pertanyaan FAQ Pusat Bantuan yang bisa dibuka-tutup. Status terbuka diumumkan ke
 * pembaca layar lewat `accessibilityState.expanded`. Teks sudah lolos validasi konten (teks polos).
 */
export function FaqItem({ question, answer, expanded, onToggle, divider }: FaqItemProps) {
  return (
    <View style={divider ? styles.divider : undefined}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityHint={expanded ? 'Ketuk untuk menutup jawaban' : 'Ketuk untuk membaca jawaban'}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <Text variant="body" style={styles.question}>
          {question}
        </Text>
        <View style={expanded ? styles.chevronOpen : undefined}>
          <Icon name="down" size={20} color={palette.gray600} />
        </View>
      </Pressable>
      {expanded ? (
        <Text variant="bodySm" color={palette.gray600} style={styles.answer}>
          {answer}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  divider: { borderBottomWidth: 1, borderBottomColor: palette.gray200 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[4] },
  pressed: { opacity: 0.6 },
  question: { flex: 1 },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  answer: { paddingBottom: space[4], paddingRight: space[6] },
});
