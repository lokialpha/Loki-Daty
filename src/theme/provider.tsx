import type { PropsWithChildren } from 'react';
import { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

import { useSQLiteContext } from 'expo-sqlite';

import { isReleasedSQLiteHandleError } from '../db/errors';
import { getSettingsSnapshot } from '../features/events/data/service';
import type { AppearancePreference } from '../features/events/domain/types';
import { darkColors, lightColors, type ThemeColors } from './tokens';

type ResolvedColorScheme = 'light' | 'dark';

type ThemeContextValue = {
  colors: ThemeColors;
  preference: AppearancePreference;
  resolvedColorScheme: ResolvedColorScheme;
  setPreference: (preference: AppearancePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  colors: lightColors,
  preference: 'system',
  resolvedColorScheme: 'light',
  setPreference: () => {},
});

export function ThemeProvider({ children }: PropsWithChildren) {
  const db = useSQLiteContext();
  const systemColorScheme = useColorScheme();
  const [preference, setPreference] = useState<AppearancePreference>('system');

  useEffect(() => {
    let active = true;

    async function loadPreference() {
      try {
        const settings = await getSettingsSnapshot(db);
        if (active) {
          setPreference(settings.appearancePreference);
        }
      } catch (error) {
        if (!isReleasedSQLiteHandleError(error)) {
          console.error(error);
        }
      }
    }

    void loadPreference();

    return () => {
      active = false;
    };
  }, [db]);

  const resolvedColorScheme: ResolvedColorScheme =
    preference === 'system'
      ? systemColorScheme === 'dark'
        ? 'dark'
        : 'light'
      : preference;

  return (
    <ThemeContext.Provider
      value={{
        colors: resolvedColorScheme === 'dark' ? darkColors : lightColors,
        preference,
        resolvedColorScheme,
        setPreference,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
