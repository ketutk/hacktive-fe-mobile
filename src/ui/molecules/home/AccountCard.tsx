import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { gradients, palette, radius } from '../../../theme';
import { Icon } from '../../atoms/Icon';
import { Text } from '../../atoms/Text';
import { MoneyText } from '../../atoms/MoneyText';
import { DecorCircle } from '../../atoms/DecorCircle';

/** Kartu rekening gradien oranye dengan motif lingkaran (Design System §4.5). */
export function AccountCard({
  accountType,
  accountNumber,
  balance,
  primary,
  width,
}: {
  accountType: string;
  accountNumber: string;
  balance: string;
  primary?: boolean;
  width?: number;
}) {
  const [hidden, setHidden] = useState(false);
  // Kartu sempit (carousel Beranda): padding 16 & nominal 22px agar "Rp18.250.000" muat satu baris.
  const narrow = !!width && width < 260;
  const balanceStyle = narrow ? { fontSize: 22, lineHeight: 28, flexShrink: 1 } : undefined;
  return (
    <LinearGradient {...gradients.account} style={[styles.card, width ? { width } : null, narrow && { padding: 16 }]}>
      <DecorCircle size={180} color="rgba(255,255,255,0.15)" style={styles.circle} />
      <View style={styles.top}>
        <View style={{ flex: 1 }}>
          <Text variant="label">{accountType}</Text>
          <Text variant="bodySm" color="rgba(14,14,14,0.8)">
            {accountNumber}
          </Text>
        </View>
        {primary ? (
          <View style={styles.badge}>
            <Text variant="overline">Utama</Text>
          </View>
        ) : null}
      </View>
      <View style={{ marginTop: 16 }}>
        <Text variant="caption" color="rgba(14,14,14,0.8)">
          Total saldo
        </Text>
        <View style={styles.balanceRow}>
          {hidden ? (
            <Text variant="display" style={balanceStyle}>
              Rp••••••
            </Text>
          ) : (
            <MoneyText amount={balance} variant="display" style={balanceStyle} numberOfLines={1} />
          )}
          <Pressable accessibilityRole="button" accessibilityLabel={hidden ? 'Tampilkan saldo' : 'Sembunyikan saldo'} onPress={() => setHidden((h) => !h)} hitSlop={10}>
            <Icon name={hidden ? 'eyeOff' : 'eye'} size={20} />
          </Pressable>
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, padding: 20, overflow: 'hidden', minHeight: 150 },
  circle: { right: -50, top: -40 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  badge: { backgroundColor: palette.white, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4 },
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 },
});
