import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useToastStore, type ToastTone } from '../../stores/toast.store';
import { fontFamily, palette, radius } from '../../theme';
import { Icon, type IconName } from '../atoms/Icon';
import { Text } from '../atoms/Text';

export type { ToastTone };

interface ToastApi {
  show: (message: string, tone?: ToastTone) => void;
}

const TONE: Record<ToastTone, { icon: IconName; color: string }> = {
  success: { icon: 'checkCircle', color: palette.success },
  info: { icon: 'info', color: palette.teal500 },
  error: { icon: 'alertCircle', color: palette.danger },
};

const VISIBLE_MS = 3000;

/**
 * Toast pill ink (Design System §4.13): muncul 3 dtk dari bawah, di atas tab bar.
 * State ada di `useToastStore`; komponen ini hanya host tampilan + animasi + timer auto-hide.
 */
export function ToastProvider({ children, bottomOffset = 88 }: { children: ReactNode; bottomOffset?: number }) {
  const insets = useSafeAreaInsets();
  const toast = useToastStore((s) => s.toast);
  const anim = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = toast?.id;

  // Tiap `show()` menaikkan `id` di store → animasi masuk diulang dan timer 3 dtk dimulai ulang.
  useEffect(() => {
    if (id === undefined) return;
    if (timer.current) clearTimeout(timer.current);
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    timer.current = setTimeout(() => {
      Animated.timing(anim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
        // Jangan hapus toast yang lebih baru yang muncul selagi animasi keluar berjalan.
        if (useToastStore.getState().toast?.id === id) useToastStore.getState().hide();
      });
    }, VISIBLE_MS);
  }, [id, anim]);

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  return (
    <>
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
    </>
  );
}

/** Referensi stabil: aksi store Zustand tidak pernah berubah, jadi aman dipakai di dependency effect. */
const toastApi: ToastApi = {
  show: (message, tone) => useToastStore.getState().show(message, tone),
};

/** API toast untuk komponen. Di luar React pakai `useToastStore.getState().show(...)`. */
export function useToast(): ToastApi {
  return toastApi;
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 20, right: 20, alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: palette.brandInk, borderRadius: radius.pill, paddingVertical: 12, paddingHorizontal: 18, maxWidth: '100%' },
  msg: { flexShrink: 1, fontFamily: fontFamily.semibold },
});
