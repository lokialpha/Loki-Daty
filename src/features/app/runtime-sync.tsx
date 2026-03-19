import { useEffect, useState } from 'react';

import { useSQLiteContext } from 'expo-sqlite';
import { useEffectEvent } from 'react';

import { isReleasedSQLiteHandleError } from '../../db/errors';
import {
  refreshNotificationPermissionStatus,
  repairReminderSchedules,
} from '../events/data/service';
import { prepareNotificationRuntimeAsync } from '../../lib/notifications/service';

let runtimeSyncPromise: Promise<void> | null = null;

function runRuntimeSyncOnce(db: ReturnType<typeof useSQLiteContext>) {
  if (!runtimeSyncPromise) {
    runtimeSyncPromise = (async () => {
      await prepareNotificationRuntimeAsync();
      await refreshNotificationPermissionStatus(db);
      await repairReminderSchedules(db);
    })().catch((error) => {
      runtimeSyncPromise = null;
      throw error;
    });
  }

  return runtimeSyncPromise;
}

export function RuntimeSync() {
  const db = useSQLiteContext();
  const [hasRun, setHasRun] = useState(false);

  const runSync = useEffectEvent(async () => {
    try {
      await runRuntimeSyncOnce(db);
    } catch (error) {
      if (!isReleasedSQLiteHandleError(error)) {
        console.error(error);
      }
    } finally {
      setHasRun(true);
    }
  });

  useEffect(() => {
    if (hasRun) {
      return;
    }

    void runSync();
  }, [hasRun, runSync]);

  return null;
}
