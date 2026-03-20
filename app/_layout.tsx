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
        <Stack.Screen name="events/new" options={{ title: 'Add Event' }} />
        <Stack.Screen name="events/[eventId]" options={{ title: 'Event Details' }} />
        <Stack.Screen name="events/[eventId]/edit" options={{ title: 'Edit Event' }} />
        <Stack.Screen name="settings/reminders" options={{ title: 'Reminder Settings' }} />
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
