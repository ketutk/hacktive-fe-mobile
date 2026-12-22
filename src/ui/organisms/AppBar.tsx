import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { sizes } from '../../theme';
import { IconButton } from '../atoms/IconButton';
import type { IconName } from '../atoms/Icon';
import { Text } from '../atoms/Text';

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

const styles = StyleSheet.create({
  appBar: { height: sizes.appBar, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  side: { width: 96, justifyContent: 'center' },
  title: { flex: 1 },
});
