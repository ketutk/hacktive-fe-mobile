import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SCREEN_PADDING, palette, sizes } from '../theme';
import { IconButton } from './Button';
import { EmptyState } from './Feedback';
import type { IconName } from './Icon';
import { Text } from './Text';

export interface AppBarAction {
  icon: IconName;
  label: string;
  onPress: () => void;
}

/** App bar 56px: tombol kembali opsional, judul, aksi kanan (Design System §4.12). */
export function AppBar({ title, back, actions }: { title?: string; back?: boolean | (() => void); actions?: AppBarAction[] }) {
  const router = useRouter();
  const onBack = typeof back === 'function' ? back : () => (router.canGoBack() ? router.back() : router.replace('/home'));
  return (
    <View style={styles.appBar}>
      <View style={styles.side}>{back ? <IconButton icon="back" label="Kembali" variant="ghost" onPress={onBack} /> : null}</View>
      <Text variant="title" align="center" numberOfLines={1} style={styles.title}>
        {title}
      </Text>
      <View style={[styles.side, { flexDirection: 'row', justifyContent: 'flex-end' }]}>
        {actions?.map((a) => (
          <IconButton key={a.icon} icon={a.icon} label={a.label} variant="ghost" onPress={a.onPress} />
        ))}
      </View>
    </View>
  );
}

/** Kerangka layar: safe area, padding 20, scroll opsional. */
export function Screen({
  children,
  scroll = true,
  padded = true,
  background = palette.white,
  edges = ['top'],
  style,
}: {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  background?: string;
  edges?: Array<'top' | 'bottom' | 'left' | 'right'>;
  style?: StyleProp<ViewStyle>;
}) {
  const body = scroll ? (
    <ScrollView
      contentContainerStyle={[padded && { paddingHorizontal: SCREEN_PADDING }, { paddingBottom: 24 }, style]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1 }, padded && { paddingHorizontal: SCREEN_PADDING }, style]}>{children}</View>
  );
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: background }}>
      {body}
    </SafeAreaView>
  );
}

/** Placeholder layar yang belum dibangun; menunjuk ID layar & task backlog. */
export function ComingSoon({ id, title, task, back }: { id: string; title: string; task: string; back?: boolean }) {
  return (
    <Screen scroll={false} padded={false}>
      <AppBar title={title} back={back} />
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: SCREEN_PADDING }}>
        <EmptyState icon="sparkles" title={`${id} · ${title}`} message={`Layar ini dibangun di backlog ${task}.`} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  appBar: { height: sizes.appBar, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  side: { width: 96, justifyContent: 'center' },
  title: { flex: 1 },
});
