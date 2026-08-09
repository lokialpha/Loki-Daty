import { useCallback, useEffect, useRef, useState } from 'react';

import { useFocusEffect } from 'expo-router';
import { AppState } from 'react-native';

type UseLiveNowOptions = {
  intervalMs?: number;
  enabled?: boolean;
};

export function useLiveNow({ intervalMs = 1000, enabled = true }: UseLiveNowOptions = {}) {
  const [now, setNow] = useState<Date>(() => new Date());
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const tick = useCallback(() => {
    setNow(new Date());
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!enabled) {
        return;
      }

      tick();

      intervalRef.current = setInterval(tick, intervalMs);

      const subscription = AppState.addEventListener('change', (nextAppState) => {
        if (nextAppState === 'active') {
          tick();
        }
      });

      return () => {
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
        subscription.remove();
      };
    }, [enabled, intervalMs, tick])
  );

  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, []);

  return now;
}
