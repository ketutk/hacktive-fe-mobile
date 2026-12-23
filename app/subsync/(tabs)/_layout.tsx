import { Tabs } from 'expo-router';
import { useRef } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette, sizes, typography } from '../../../src/theme';
import { useNotifications } from '../../../src/hooks/queries';
import { needsRefetch } from '../../../src/hooks/useScreenRefresh';
import { Icon, type IconName } from '../../../src/ui/atoms';

const TABS: Array<{ name: string; title: string; icon: IconName }> = [
  { name: 'index', title: 'Ringkasan', icon: 'wallet' },
  { name: 'calendar', title: 'Kalender', icon: 'calendar' },
  { name: 'notifications', title: 'Notifikasi', icon: 'bell' },
  { name: 'settings', title: 'Pengaturan', icon: 'settings' },
];

/** Tab bar SubSync (PRD §5.1): Ringkasan · Kalender · Notifikasi · Pengaturan. */
export default function SubsyncTabsLayout() {
  const insets = useSafeAreaInsets();
  const notifications = useNotifications();
  const notificationsRef = useRef(notifications);
  notificationsRef.current = notifications;
  const unread = notifications.data?.unreadCount ?? 0;
  return (
    <Tabs
      // Badge ikut segar saat tab mana pun difokuskan (Q-07): dulu hanya layar Notifikasi yang memuat
      // ulang daftar ini, jadi pengingat baru tidak menaikkan badge sampai inbox dibuka.
      screenListeners={{
        focus: () => {
          const q = notificationsRef.current;
          if (needsRefetch(q)) void q.refetch();
        },
      }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.gray900,
        tabBarLabelStyle: { ...typography.caption, fontSize: 11 },
        tabBarInactiveTintColor: palette.gray500,
        // 64 + safe area (Design System §4.11). Tinggi tetap membuat label tertutup navigasi 3 tombol Android.
        tabBarStyle: { height: sizes.tabBar + insets.bottom, borderTopColor: palette.gray200, backgroundColor: palette.white },
        sceneStyle: { backgroundColor: palette.white },
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarBadge: t.name === 'notifications' && unread > 0 ? unread : undefined,
            tabBarBadgeStyle: { backgroundColor: palette.orange400, color: palette.gray900 },
            tabBarIcon: ({ focused }) => (
              <View style={{ width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? palette.lime200 : 'transparent' }}>
                <Icon name={t.icon} size={22} color={focused ? palette.gray900 : palette.gray500} />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
