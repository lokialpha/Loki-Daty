import { useLanguage } from '../../src/i18n/provider';
import { useEffect, useRef, useState, type ComponentProps } from 'react';

import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Tabs } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';

import { subscribeRuntimeSync } from '../../src/features/app/runtime-sync';
import {
  getUnreadNotificationCount,
  subscribeNotificationHistory,
} from '../../src/features/notifications/data/service';
import { useTheme } from '../../src/theme/provider';
import { type ThemeColors } from '../../src/theme/tokens';

type TabIconName = ComponentProps<typeof Ionicons>['name'];

function TabIcon({ name, color, focused, reduceMotion, unread = false }: {
  name: TabIconName;
  color: string;
  focused: boolean;
  reduceMotion: boolean;
  unread?: boolean;
}) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const progress = useRef(new Animated.Value(focused ? 1 : 0)).current;

  useEffect(() => {
    const target = focused ? 1 : 0;
    if (reduceMotion) {
      progress.setValue(target);
      return;
    }

    const animation = Animated.timing(progress, {
      toValue: target,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [focused, progress, reduceMotion]);

  return (
    <View style={styles.iconShell}>
      <Animated.View
        pointerEvents="none"
        style={[styles.indicator, {
          opacity: progress,
          transform: [{ scaleX: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [0.7, 1],
          }) }],
        }]}
      />
      <Ionicons name={name} size={22} color={color} />
      {unread ? <View style={styles.unreadDot} /> : null}
    </View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { t } = useLanguage();
  const [reduceMotion, setReduceMotion] = useState(true);
  const [hasUnreadNotifications, setHasUnreadNotifications] = useState(false);

  useEffect(() => {
    let active = true;
    let receivedChange = false;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      receivedChange = true;
      setReduceMotion(enabled);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active && !receivedChange) setReduceMotion(enabled);
    }).catch(() => {});
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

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
    const unsubscribeSync = subscribeRuntimeSync(() => {
      void loadUnreadState();
    });

    return () => {
      active = false;
      unsubscribe();
      unsubscribeSync();
    };
  }, [db]);

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTitleStyle: { fontSize: 24, fontWeight: '800' },
        headerTintColor: colors.textPrimary,
        headerShadowVisible: false,
        sceneStyle: {
          backgroundColor: colors.background,
        },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarHideOnKeyboard: true,
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        tabBarItemStyle: { borderRadius: 18, marginHorizontal: 3, marginVertical: 2 },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingHorizontal: 8,
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom + 4,
          paddingTop: 4,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          headerShown: false,
          title: t('Home', 'ပင်မ'),
          tabBarIcon: ({ color, focused }) =>
            <TabIcon name={focused ? 'home' : 'home-outline'} color={color}
              focused={focused} reduceMotion={reduceMotion} />,
        }}
      />
      <Tabs.Screen
        name="events/index"
        options={{
          title: t('Events', 'မှတ်တမ်း'),
          tabBarIcon: ({ color, focused }) =>
            <TabIcon name={focused ? 'albums' : 'albums-outline'} color={color}
              focused={focused} reduceMotion={reduceMotion} />,
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: t('Notifications', 'အသိပေးချက်များ'),
          tabBarLabel: t('Inbox', 'စာဝင်'),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name={focused ? 'notifications' : 'notifications-outline'} color={color}
              focused={focused} reduceMotion={reduceMotion} unread={hasUnreadNotifications} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('Settings', 'ဆက်တင်'),
          tabBarIcon: ({ color, focused }) =>
            <TabIcon name={focused ? 'settings' : 'settings-outline'} color={color}
              focused={focused} reduceMotion={reduceMotion} />,
        }}
      />
    </Tabs>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    iconShell: {
      width: 48,
      height: 28,
      alignItems: 'center',
      justifyContent: 'center',
    },
    indicator: {
      ...StyleSheet.absoluteFillObject,
      borderRadius: 14,
      backgroundColor: colors.accentSoft,
    },
    unreadDot: {
      backgroundColor: colors.danger,
      borderColor: colors.surface,
      borderRadius: 999,
      borderWidth: 2,
      height: 12,
      position: 'absolute',
      right: 9,
      top: 0,
      width: 12,
    },
  });
}
