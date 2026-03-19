import { SymbolView } from 'expo-symbols';
import { Tabs } from 'expo-router';

import { useTheme } from '../../src/theme/provider';

type TabIconProps = {
  color: string;
  size: number;
  focused: boolean;
};

function HomeTabIcon({ color, size, focused }: TabIconProps) {
  return (
    <SymbolView
      name={focused ? { ios: 'house.fill', android: 'home', web: 'home' } : { ios: 'house', android: 'home', web: 'home' }}
      size={size}
      tintColor={color}
    />
  );
}

function EventsTabIcon({ color, size, focused }: TabIconProps) {
  return (
    <SymbolView
      name={
        focused
          ? { ios: 'calendar.badge.clock', android: 'calendar_month', web: 'calendar_month' }
          : { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }
      }
      size={size}
      tintColor={color}
    />
  );
}

function SettingsTabIcon({ color, size, focused }: TabIconProps) {
  return (
    <SymbolView
      name={
        focused
          ? { ios: 'gearshape.fill', android: 'settings', web: 'settings' }
          : { ios: 'gearshape', android: 'settings', web: 'settings' }
      }
      size={size}
      tintColor={color}
    />
  );
}

export default function TabsLayout() {
  const { colors } = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.surface,
        },
        headerTintColor: colors.textPrimary,
        headerShadowVisible: false,
        sceneStyle: {
          backgroundColor: colors.background,
        },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarHideOnKeyboard: true,
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '700',
        },
        tabBarIconStyle: {
          marginBottom: 2,
        },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 72,
          paddingBottom: 8,
          paddingTop: 8,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Loki - Daty',
          tabBarLabel: 'Home',
          tabBarIcon: HomeTabIcon,
        }}
      />
      <Tabs.Screen
        name="events/index"
        options={{
          title: 'All Events',
          tabBarLabel: 'Events',
          tabBarIcon: EventsTabIcon,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarLabel: 'Settings',
          tabBarIcon: SettingsTabIcon,
        }}
      />
    </Tabs>
  );
}
