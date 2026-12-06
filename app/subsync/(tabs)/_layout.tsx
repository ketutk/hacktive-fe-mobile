import { Tabs } from 'expo-router';
import { palette, sizes, typography } from '../../../src/theme';
import { Icon, type IconName } from '../../../src/ui';

const TABS: Array<{ name: string; title: string; icon: IconName }> = [
  { name: 'index', title: 'Ringkasan', icon: 'wallet' },
  { name: 'calendar', title: 'Kalender', icon: 'calendar' },
  { name: 'notifications', title: 'Notifikasi', icon: 'bell' },
  { name: 'settings', title: 'Pengaturan', icon: 'settings' },
];

/** Tab bar SubSync (PRD §5.1): Ringkasan · Kalender · Notifikasi · Pengaturan. */
export default function SubsyncTabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.gray900,
        tabBarInactiveTintColor: palette.gray500,
        tabBarLabelStyle: { ...typography.caption, fontSize: 11 },
        tabBarStyle: { height: sizes.tabBar + 8, borderTopColor: palette.gray200, backgroundColor: palette.white },
        sceneStyle: { backgroundColor: palette.white },
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ focused }) => <Icon name={t.icon} size={22} color={focused ? palette.teal700 : palette.gray500} />,
          }}
        />
      ))}
    </Tabs>
  );
}
