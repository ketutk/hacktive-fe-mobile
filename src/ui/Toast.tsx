import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette, radius } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type ToastTone = 'success' | 'info' | 'error';

interface ToastApi {
  show: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const TONE: Record<ToastTone, { icon: IconName; color: string }> = {
  success: { icon: 'checkCircle', color: palette.success },
  info: { icon: 'info', color: palette.teal500 },
  error: { icon: 'alertCircle', color: palette.danger },
};

/** Toast pill ink (Design System §4.13): muncul 3 dtk dari bawah, di atas tab bar. */
export function ToastProvider({ children, bottomOffset = 88 }: { children: ReactNode; bottomOffset?: number }) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<{ id: number; message: string; tone: ToastTone } | null>(null);
  const anim = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);

  const show = useCallback(
    (message: string, tone: ToastTone = 'success') => {
      if (timer.current) clearTimeout(timer.current);
      seq.current += 1;
      setToast({ id: seq.current, message, tone });
      anim.setValue(0);
      Animated.timing(anim, { toValue: 1, duration: 200, useNativeDriver: true }).start();
      timer.current = setTimeout(() => {
        Animated.timing(anim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => setToast(null));
      }, 3000);
    },
    [anim]
  );

  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast ? (
        <View pointerEvents="none" style={[styles.host, { bottom: bottomOffset + insets.bottom }]}>
          <Animated.View
            accessibilityLiveRegion="polite"
            style={[styles.pill, { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }]}
          >
            <Icon name={TONE[toast.tone].icon} size={20} color={TONE[toast.tone].color} />
            <Text variant="bodySm" color={palette.white} style={styles.msg}>
              {toast.message}
            </Text>
          </Animated.View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast harus dipakai di dalam <ToastProvider>');
  return ctx;
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 20, right: 20, alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: palette.brandInk, borderRadius: radius.pill, paddingVertical: 12, paddingHorizontal: 18, maxWidth: '100%' },
  msg: { flexShrink: 1, fontFamily: 'PlusJakartaSans_600SemiBold' },
});
