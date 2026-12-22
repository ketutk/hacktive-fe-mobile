import { useEffect, useRef } from 'react';
import { Animated, Easing, Modal, StyleSheet, View } from 'react-native';
import { motion, palette, radius } from '../../../theme';
import { Icon } from '../../atoms/Icon';
import { Text } from '../../atoms/Text';

export type BiometricPromptState = 'idle' | 'scanning' | 'success' | 'failed';

/**
 * Simulasi prompt biometrik (mode mock/web). Di perangkat native prompt OS yang tampil, jadi
 * komponen ini hanya dipakai bila `biometricGate.*Simulated()` bernilai true.
 */
export function BiometricPrompt({ state, label = 'Face ID', message }: { state: BiometricPromptState; label?: string; message?: string }) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (state !== 'scanning') {
      pulse.stopAnimation();
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: motion.biometricScan / 2, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: motion.biometricScan / 2, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [state, pulse]);

  const icon = state === 'success' ? 'checkCircle' : state === 'failed' ? 'alertCircle' : label === 'Face ID' ? 'faceId' : 'fingerprint';
  const color = state === 'success' ? palette.success : state === 'failed' ? palette.danger : palette.white;
  const text = state === 'success' ? 'Berhasil' : state === 'failed' ? `${label} tidak dikenali` : message ?? `Memindai ${label}…`;

  return (
    <Modal visible={state !== 'idle'} transparent animationType="fade" statusBarTranslucent>
      <View style={styles.fill} accessibilityLiveRegion="polite">
        <View style={styles.hud}>
          <Animated.View style={{ transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] }}>
            <Icon name={icon} size={64} color={color} strokeWidth={1.6} />
          </Animated.View>
          <Text variant="label" color={palette.white} align="center">
            {text}
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(14,14,14,0.25)' },
  hud: { width: 168, minHeight: 168, borderRadius: radius.dialog, backgroundColor: 'rgba(14,14,14,0.86)', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 16 },
});
