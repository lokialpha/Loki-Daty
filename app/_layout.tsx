import { useLanguage } from '../src/i18n/provider';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SQLiteProvider } from 'expo-sqlite';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { initializeDatabase } from '../src/db/bootstrap';
import { DATABASE_NAME } from '../src/db/client';
import { RuntimeSync } from '../src/features/app/runtime-sync';
import { ThemeProvider, useTheme } from '../src/theme/provider';

function RootNavigator() {
  const { colors, resolvedColorScheme } = useTheme();
  const { t } = useLanguage();

  return (
    <>
      <RuntimeSync />
      <StatusBar style={resolvedColorScheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: {
            backgroundColor: colors.surface,
          },
          headerTintColor: colors.textPrimary,
          headerShadowVisible: false,
          contentStyle: {
            backgroundColor: colors.background,
          },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="events/new" options={{ title: t('Add Event', 'မှတ်တမ်းထည့်ရန်') }} />
        <Stack.Screen name="events/[eventId]" options={{ title: t('Event Details', 'အသေးစိတ်') }} />
        <Stack.Screen name="events/[eventId]/edit" options={{ title: t('Edit Event', 'မှတ်တမ်းပြင်ရန်') }} />
        <Stack.Screen name="events/[eventId]/share" options={{ title: t('Card Studio', 'ကတ်စတူဒီယို') }} />
        <Stack.Screen name="capsules" options={{ title: t('Time Capsule', 'အမှတ်တရသေတ္တာ') }} />
        <Stack.Screen name="settings/reminders" options={{ title: t('Reminder Settings', 'သတိပေးချိန်များ') }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SQLiteProvider databaseName={DATABASE_NAME} onInit={initializeDatabase}>
        <ThemeProvider>
          <RootNavigator />
        </ThemeProvider>
      </SQLiteProvider>
    </SafeAreaProvider>
  );
}
