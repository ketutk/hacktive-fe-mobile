import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePushPreviewStore, type PushMessage } from '../../stores/push-preview.store';
import { fontFamily, palette, radius, shadow } from '../../theme';
import { Text } from '../atoms/Text';

export type { PushMessage };

interface PushApi {
  show: (m: PushMessage) => void;
}

/** Referensi stabil: aksi store Zustand tidak pernah berubah. Di luar React pakai `usePushPreviewStore.getState().show(...)`. */
const pushApi: PushApi = { show: (m) => usePushPreviewStore.getState().show(m) };
export const usePush = (): PushApi => pushApi;

const VISIBLE_MS = 6000;

/**
 * M-13 Simulasi push: kartu notifikasi ala layar kunci "wondr by BNI · sekarang" yang turun dari atas.
 * Ketuk membuka deep link, geser/tunggu untuk menutup. Dipicu dari menu dev (mode mock).
 * State ada di `usePushPreviewStore`; komponen ini hanya host tampilan + animasi + timer.
 */
export function PushProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const msg = usePushPreviewStore((s) => s.message);
  const y = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    const current = usePushPreviewStore.getState().message;
    Animated.timing(y, { toValue: 0, duration: 220, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      // Jangan hapus kartu baru yang muncul selagi animasi keluar berjalan.
      if (usePushPreviewStore.getState().message === current) usePushPreviewStore.getState().hide();
    });
  }, [y]);

  // Tiap `show()` menyimpan objek baru di store → animasi masuk diulang dan timer 6 dtk dimulai ulang.
  useEffect(() => {
    if (!msg) return;
    if (timer.current) clearTimeout(timer.current);
    y.setValue(0);
    Animated.timing(y, { toValue: 1, duration: 280, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: true }).start();
    timer.current = setTimeout(hide, VISIBLE_MS);
  }, [msg, y, hide]);

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  return (
    <>
      {children}
      {msg ? (
        <Animated.View
          pointerEvents="box-none"
          style={[styles.wrap, { top: insets.top + 8, opacity: y, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [-90, 0] }) }] }]}
          accessibilityLiveRegion="assertive"
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Notifikasi wondr: ${msg.title}. ${msg.body}`}
            onPress={() => {
              const href = msg.href;
              hide();
              if (href) router.push(href);
            }}
            style={styles.card}
          >
            <View style={styles.appIcon}>
              <Text style={{ fontFamily: fontFamily.extrabold, fontSize: 20, lineHeight: 24 }} color={palette.white}>
                w
              </Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <View style={styles.meta}>
                <Text variant="caption" color="rgba(255,255,255,0.7)">
                  wondr by BNI
                </Text>
                <Text variant="caption" color="rgba(255,255,255,0.7)">
                  sekarang
                </Text>
              </View>
              <Text variant="label" color={palette.white} numberOfLines={1}>
                {msg.title}
              </Text>
              <Text variant="caption" color="rgba(255,255,255,0.9)" numberOfLines={2}>
                {msg.body}
              </Text>
            </View>
          </Pressable>
        </Animated.View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 1000 },
  card: { flexDirection: 'row', gap: 12, padding: 12, borderRadius: radius.alert + 4, backgroundColor: 'rgba(30,30,30,0.92)', ...shadow.sheet },
  appIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: palette.brandOrange, alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', justifyContent: 'space-between' },
});
