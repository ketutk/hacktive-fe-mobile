import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { palette } from '../../theme';
import { WondrLogo } from '../domain/WondrLogo';

const hiddenState = (s: string | null | undefined) => s === 'inactive' || s === 'background';

/**
 * Template guard · menutup layar dengan logo saat aplikasi tidak aktif, agar saldo/nominal
 * tidak terekam di cuplikan app switcher iOS (temuan T10).
 *
 * Catatan platform:
 * - iOS: state `inactive` terpicu sebelum cuplikan diambil → konten tertutup di app switcher.
 *   State ini juga muncul saat Face ID, Pusat Notifikasi, atau dialog izin tampil; itu disengaja.
 * - Android: cuplikan bisa diambil sebelum `background` sampai ke JS. Perlindungan penuh butuh
 *   FLAG_SECURE (mis. expo-screen-capture) — di luar cakupan refactor UI ini.
 */
export function PrivacyShield() {
  const [hidden, setHidden] = useState(() => hiddenState(AppState.currentState));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setHidden(hiddenState(s)));
    return () => sub.remove();
  }, []);
  if (!hidden) return null;
  return (
    <View style={[StyleSheet.absoluteFill, styles.shield]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <WondrLogo size="lg" />
    </View>
  );
}

const styles = StyleSheet.create({
  shield: { backgroundColor: palette.gray25, alignItems: 'center', justifyContent: 'center', zIndex: 100, elevation: 100 },
});
