import { createContext, useContext, useMemo, type ReactElement, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type RefreshControlProps, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SCREEN_PADDING, palette, space } from '../../theme';
import { PrivacyShield } from './PrivacyShield';

export type ScreenEdge = 'top' | 'bottom';

export interface ScreenTemplateProps {
  /** Slot header tetap (biasanya `AppBar`). Ditaruh tepat di bawah safe-area atas. */
  header?: ReactNode;
  /** Slot tetap di bawah header dan tidak ikut bergulir (FilterChips, kolom cari). */
  subHeader?: ReactNode;
  /** Slot dasar layar (biasanya `StickyActionBar`). Template menambahkan inset bawah di sini. */
  footer?: ReactNode;
  /** Warna area safe-area di bawah footer; samakan dengan latar footer (mis. putih). Bawaan = `background`. */
  footerBackground?: string;
  /**
   * Lapisan dekoratif di belakang seluruh layar (blob/lingkaran), diposisikan absolut terhadap
   * tepi layar (termasuk area status bar). Tidak menerima sentuhan.
   */
  backdrop?: ReactNode;
  /**
   * Slot aksi mengambang (biasanya `FloatingAction`), menempel di bawah di atas konten.
   * Template menaruhnya 16 di atas tepi bawah aman dan menambah ruang kosong di ujung konten
   * sebesar `FLOATING_CLEARANCE` supaya item terakhir tidak tertutup.
   */
  floating?: ReactNode;
  /**
   * - `scroll` (bawaan): children dibungkus ScrollView dengan padding & jarak standar.
   * - `static`: children mengisi sisa tinggi apa adanya; dipakai organism daftar (FlatList)
   *   yang mengelola scroll sendiri dan membaca jarak standar lewat `useScreenLayout()`.
   */
  mode?: 'scroll' | 'static';
  /** RefreshControl untuk mode `scroll` (dari `useScreenRefresh`). */
  refreshControl?: ReactElement<RefreshControlProps>;
  /** Bungkus isi + footer dengan KeyboardAvoidingView (layar berisi input). */
  keyboard?: boolean;
  /** Tutup layar dengan PrivacyShield saat aplikasi tidak aktif (layar berisi saldo/nominal). */
  sensitive?: boolean;
  /** Padding horizontal 20 untuk isi mode `scroll`. Bawaan `true`. */
  padded?: boolean;
  /** Jarak vertikal antar-anak langsung pada mode `scroll`. Bawaan 16. */
  gap?: number;
  background?: string;
  /**
   * Tepi safe-area yang ditangani template. Bawaan `['top','bottom']`.
   * Layar di dalam tab bar memakai `['top']` karena tab bar sudah menangani tepi bawah.
   */
  edges?: ScreenEdge[];
  /**
   * `true` (bawaan): template memberi padding bawah pada container scroll.
   * `false`: anak terakhir yang menangani sendiri lewat `useScreenLayout().bottom`
   * (mis. `SurfacePanel`, agar latar putih panel menerus sampai dasar layar).
   */
  contentInset?: boolean;
  /** Gaya tambahan untuk contentContainer mode `scroll`. */
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
  children: ReactNode;
}

/** Jarak standar isi layar, dibagikan ke organism daftar (mode `static`). */
export interface ScreenLayout {
  horizontal: number;
  top: number;
  bottom: number;
  gap: number;
}

/** Ruang di ujung konten untuk aksi mengambang: tinggi tombol 56 + jarak 16 dari dasar + 44 napas. */
export const FLOATING_CLEARANCE = 116;
const FLOATING_OFFSET = space[4];

const DEFAULT_LAYOUT: ScreenLayout = { horizontal: SCREEN_PADDING, top: 0, bottom: space[6], gap: space[4] };
const LayoutCtx = createContext<ScreenLayout>(DEFAULT_LAYOUT);

/** Dibaca organism daftar agar padding FlatList sama dengan layar `scroll`. */
export const useScreenLayout = () => useContext(LayoutCtx);

/**
 * Template · kerangka layar standar: safe-area, slot header/subHeader/footer, container scroll,
 * jarak konsisten, KeyboardAvoidingView opsional, dan PrivacyShield opsional.
 * Tanpa logika bisnis: data, query, dan navigasi tetap milik layar (container) di `app/`.
 */
export function ScreenTemplate({
  header,
  subHeader,
  footer,
  footerBackground,
  backdrop,
  floating,
  mode = 'scroll',
  refreshControl,
  keyboard = false,
  sensitive = false,
  padded = true,
  gap = space[4],
  background = palette.gray25,
  edges = ['top', 'bottom'],
  contentInset = true,
  contentStyle,
  testID,
  children,
}: ScreenTemplateProps) {
  const insets = useSafeAreaInsets();
  const top = edges.includes('top') ? insets.top : 0;
  const safeBottom = edges.includes('bottom') ? insets.bottom : 0;

  // Inset bawah dipasang di footer bila ada; bila tidak, di ujung isi yang bergulir.
  const layout = useMemo<ScreenLayout>(
    () => ({
      horizontal: padded ? SCREEN_PADDING : 0,
      // Isi yang berada tepat di bawah chip/kolom cari diberi jarak 16 dari slot tersebut.
      top: subHeader ? space[4] : 0,
      bottom: (footer ? 0 : safeBottom) + space[6] + (floating ? FLOATING_CLEARANCE : 0),
      gap,
    }),
    [padded, subHeader, footer, floating, safeBottom, gap],
  );

  const body =
    mode === 'scroll' ? (
      <ScrollView
        style={styles.fill}
        refreshControl={refreshControl}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[{ paddingHorizontal: layout.horizontal, paddingTop: layout.top, paddingBottom: contentInset ? layout.bottom : 0, gap: layout.gap }, contentStyle]}
      >
        {children}
      </ScrollView>
    ) : (
      <View style={styles.fill}>{children}</View>
    );

  const footerSlot = footer ? <View style={{ paddingBottom: safeBottom, backgroundColor: footerBackground ?? background }}>{footer}</View> : null;

  return (
    <LayoutCtx.Provider value={layout}>
      <View style={[styles.root, { paddingTop: top, backgroundColor: background }]} testID={testID}>
        {backdrop ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            {backdrop}
          </View>
        ) : null}
        {header}
        {subHeader}
        {keyboard ? (
          // iOS: 'padding' mendorong footer naik di atas keyboard. Android: adjustResize bawaan sudah cukup.
          <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            {body}
            {footerSlot}
          </KeyboardAvoidingView>
        ) : (
          <>
            {body}
            {footerSlot}
          </>
        )}
        {floating ? (
          <View style={[styles.floating, { bottom: safeBottom + FLOATING_OFFSET }]} pointerEvents="box-none">
            {floating}
          </View>
        ) : null}
        {sensitive ? <PrivacyShield /> : null}
      </View>
    </LayoutCtx.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fill: { flex: 1 },
  floating: { position: 'absolute', left: SCREEN_PADDING, right: SCREEN_PADDING },
});
