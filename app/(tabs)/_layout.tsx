import { useEffect, useState } from 'react';

import { SymbolView } from 'expo-symbols';
import { Tabs } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { AppState, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  getUnreadNotificationCount,
  subscribeNotificationHistory,
} from '../../src/features/notifications/data/service';
import { useTheme } from '../../src/theme/provider';
import { type ThemeColors } from '../../src/theme/tokens';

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

function NotificationsTabIcon({
  color,
  size,
  focused,
  hasUnread,
  colors,
}: TabIconProps & {
  hasUnread: boolean;
  colors: ThemeColors;
}) {
  const styles = createStyles(colors);

  return (
    <View style={styles.iconShell}>
      <SymbolView
        name={
          focused
            ? { ios: 'bell.badge.fill', android: 'notifications', web: 'notifications' }
            : { ios: 'bell', android: 'notifications', web: 'notifications' }
        }
        size={size}
        tintColor={color}
      />
      {hasUnread ? <View style={styles.unreadDot} /> : null}
    </View>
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

const TAB_BAR_BASE_HEIGHT = 72;
const TAB_BAR_PADDING_BOTTOM = 8;
const TAB_BAR_PADDING_TOP = 8;

export default function TabsLayout() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [hasUnreadNotifications, setHasUnreadNotifications] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadUnreadState() {
      try {
        const unreadCount = await getUnreadNotificationCount(db);
        if (active) {
          setHasUnreadNotifications(unreadCount > 0);
        }
      } catch {
        if (active) {
          setHasUnreadNotifications(false);
        }
      }
    }

    void loadUnreadState();

    const unsubscribe = subscribeNotificationHistory(() => {
      void loadUnreadState();
    });
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        return;
      }

      void loadUnreadState();
    });

    return () => {
      active = false;
      unsubscribe();
      appStateSubscription.remove();
    };
  }, [db]);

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
        tabBarShowLabel: false,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: TAB_BAR_BASE_HEIGHT + insets.bottom,
          paddingBottom: TAB_BAR_PADDING_BOTTOM + insets.bottom,
          paddingTop: TAB_BAR_PADDING_TOP,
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
        name="notifications"
        options={{
          title: 'Notifications',
          tabBarLabel: 'Notifications',
          tabBarIcon: ({ color, size, focused }) => (
            <NotificationsTabIcon
              color={color}
              size={size}
              focused={focused}
              hasUnread={hasUnreadNotifications}
              colors={colors}
            />
          ),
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

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    iconShell: {
      minHeight: 24,
      minWidth: 24,
    },
    unreadDot: {
      backgroundColor: colors.danger,
      borderColor: colors.surface,
      borderRadius: 999,
      borderWidth: 2,
      height: 12,
      position: 'absolute',
      right: -2,
      top: -2,
      width: 12,
    },
  });
}
