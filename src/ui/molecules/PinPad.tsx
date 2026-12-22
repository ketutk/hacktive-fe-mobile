import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { palette } from '../../theme';
import { Icon } from '../atoms/Icon';
import { Text } from '../atoms/Text';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '<'] as const;

/**
 * Input PIN 6 digit (keypad numerik + titik). Dipakai fallback "Pakai PIN wondr" (M-15, hanya UI di mode mock;
 * lihat BE-HANDOFF §B1). `resetKey` mengosongkan input, mis. setelah PIN salah.
 */
export function PinPad({ onComplete, error, resetKey, length = 6 }: { onComplete: (pin: string) => void; error?: string; resetKey?: number; length?: number }) {
  const [pin, setPin] = useState('');

  useEffect(() => setPin(''), [resetKey]);

  const press = (k: string) => {
    if (k === '<') return setPin((p) => p.slice(0, -1));
    if (!k || pin.length >= length) return;
    const next = pin + k;
    setPin(next);
    if (next.length === length) onComplete(next);
  };

  return (
    <View style={{ alignItems: 'center', gap: 20 }}>
      <View style={styles.dots} accessibilityLabel={`${pin.length} dari ${length} digit PIN terisi`}>
        {Array.from({ length }, (_, i) => (
          <View key={i} style={[styles.dot, i < pin.length && styles.dotOn, !!error && styles.dotErr]} />
        ))}
      </View>
      <Text variant="caption" color={error ? palette.danger : palette.gray600} align="center" style={{ minHeight: 16 }}>
        {error ?? ' '}
      </Text>
      <View style={styles.grid}>
        {KEYS.map((k, i) =>
          k === '' ? (
            <View key={i} style={styles.key} />
          ) : (
            <Pressable key={i} accessibilityRole="button" accessibilityLabel={k === '<' ? 'Hapus digit' : `Angka ${k}`} onPress={() => press(k)} style={({ pressed }) => [styles.key, pressed && { backgroundColor: palette.gray50 }]}>
              {k === '<' ? <Icon name="backspace" size={24} /> : <Text variant="h2">{k}</Text>}
            </Pressable>
          )
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', gap: 14 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: palette.gray300 },
  dotOn: { backgroundColor: palette.gray900, borderColor: palette.gray900 },
  dotErr: { borderColor: palette.danger, backgroundColor: palette.dangerBg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', width: 264, justifyContent: 'space-between', rowGap: 8 },
  key: { width: 80, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
});
