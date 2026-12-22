import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette, radius, shadow } from '../../theme';
import { Button, type ButtonVariant } from '../atoms/Button';
import { Text } from '../atoms/Text';

const EASE = Easing.bezier(0.2, 0.8, 0.2, 1);
const OVERLAY = 'rgba(14,14,14,0.4)';

/** Bottom sheet (Design System §4.10): radius atas 28, handle 36×4, overlay 40%, masuk 280ms. */
export function BottomSheet({
  visible,
  onClose,
  children,
  title,
  dismissable = true,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  title?: string;
  dismissable?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const y = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (visible) {
      y.setValue(1);
      Animated.timing(y, { toValue: 0, duration: 280, easing: EASE, useNativeDriver: true }).start();
    }
  }, [visible, y]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={dismissable ? onClose : undefined} statusBarTranslucent>
      <View style={styles.fill}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: OVERLAY }]} onPress={dismissable ? onClose : undefined} accessibilityLabel="Tutup" />
        <Animated.View
          style={[styles.sheet, { paddingBottom: 24 + insets.bottom, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [0, 600] }) }] }]}
          accessibilityViewIsModal
        >
          <View style={styles.handle} />
          {title ? (
            <Text variant="h3" style={{ marginBottom: 16 }}>
              {title}
            </Text>
          ) : null}
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

export interface DialogAction {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
}

/** Dialog 320px radius 24; tombol ditumpuk vertikal (primer di atas) atau berdampingan 50/50. */
export function Dialog({
  visible,
  title,
  message,
  actions,
  layout = 'stacked',
  onClose,
}: {
  visible: boolean;
  title: string;
  message?: string;
  actions: DialogAction[];
  layout?: 'stacked' | 'row';
  onClose?: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.fill, styles.center, { backgroundColor: OVERLAY }]}>
        <View style={styles.dialog} accessibilityViewIsModal>
          <Text variant="h3">{title}</Text>
          {message ? (
            <Text variant="body" color={palette.gray600} style={{ marginTop: 8 }}>
              {message}
            </Text>
          ) : null}
          <View style={[styles.actions, layout === 'row' && { flexDirection: 'row' }]}>
            {actions.map((a) => (
              <Button
                key={a.label}
                label={a.label}
                variant={a.variant ?? 'primary'}
                size="M"
                onPress={a.onPress}
                style={layout === 'row' ? { flex: 1 } : undefined}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  center: { justifyContent: 'center', alignItems: 'center', padding: 24 },
  sheet: { backgroundColor: palette.white, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, padding: 24, ...shadow.sheet },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: palette.gray300, marginBottom: 16, marginTop: -8 },
  dialog: { width: 320, maxWidth: '100%', backgroundColor: palette.white, borderRadius: radius.dialog, padding: 24 },
  actions: { marginTop: 24, gap: 12 },
});
