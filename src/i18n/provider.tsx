import { File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { type Language, translator } from './format';

const key = 'loki-daty-language';
const listeners = new Set<() => void>();
let current: Language | undefined;

export function getLanguage(): Language {
  if (current) return current;
  try {
    const file = Platform.OS === 'web' ? null : new File(Paths.document, key);
    const stored = file ? (file.exists ? file.textSync() : null) : globalThis.localStorage?.getItem(key);
    current = stored === 'my' ? 'my' : 'en';
  } catch {
    current = 'en';
  }
  return current;
}

function setLanguage(language: Language) {
  if (language === getLanguage()) return;
  if (Platform.OS === 'web') {
    globalThis.localStorage.setItem(key, language);
  } else {
    new File(Paths.document, key).write(language);
  }
  current = language;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useLanguage() {
  const language = useSyncExternalStore(subscribe, getLanguage, () => 'en' as const);
  return { language, setLanguage, t: translator(language) };
}
