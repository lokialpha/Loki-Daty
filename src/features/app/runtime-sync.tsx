import { useEffect, useRef } from 'react';

import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffectEvent } from 'react';
import { AppState, Platform } from 'react-native';
import {
  addNotificationReceivedListener,
  addNotificationResponseReceivedListener,
  clearLastNotificationResponse,
  getLastNotificationResponse,
} from 'expo-notifications/build/NotificationsEmitter';
import type {
  Notification,
  NotificationResponse,
} from 'expo-notifications/build/Notifications.types';

import { isReleasedSQLiteHandleError } from '../../db/errors';
import {
  repairReminderSchedules,
  repairStaleProfileImageUris,
  refreshNotificationPermissionStatus,
} from '../events/data/service';
import {
  recordDeliveredNotification,
  recordOpenedNotification,
} from '../notifications/data/service';
import {
  parseReminderNotificationData,
  prepareNotificationRuntimeAsync,
} from '../../lib/notifications/service';

let runtimeSyncPromise: Promise<void> | null = null;

function runRuntimeSync(db: ReturnType<typeof useSQLiteContext>) {
  if (!runtimeSyncPromise) {
    runtimeSyncPromise = (async () => {
      await prepareNotificationRuntimeAsync();
      await refreshNotificationPermissionStatus(db);
      if (Platform.OS === 'web') {
        await repairStaleProfileImageUris(db);
      }
      await repairReminderSchedules(db);
    })().finally(() => {
      runtimeSyncPromise = null;
    });
  }

  return runtimeSyncPromise;
}

function clearLastNotificationResponseSafely() {
  try {
    clearLastNotificationResponse();
  } catch {
    // Ignore runtimes that do not expose the API.
  }
}

function getLastNotificationResponseSafely() {
  try {
    return getLastNotificationResponse();
  } catch {
    return null;
  }
}

export function RuntimeSync() {
  const db = useSQLiteContext();
  const handledResponseIdsRef = useRef<Set<string>>(new Set());

  const runSync = useEffectEvent(async () => {
    try {
      await runRuntimeSync(db);
    } catch (error) {
      if (!isReleasedSQLiteHandleError(error)) {
        console.error(error);
      }
    }
  });

  const handleDeliveredNotification = useEffectEvent(async (notification: Notification) => {
    const data = parseReminderNotificationData(notification.request.content.data);
    if (!data) {
      return;
    }

    try {
      await recordDeliveredNotification(db, {
        eventId: data.eventId,
        notificationId: notification.request.identifier,
        title: notification.request.content.title ?? 'Reminder',
        message: notification.request.content.body ?? '',
        scheduledAt: data.scheduledAt,
        triggeredAt: new Date().toISOString(),
      });
    } catch (error) {
      if (!isReleasedSQLiteHandleError(error)) {
        console.error(error);
      }
    }
  });

  const handleNotificationResponse = useEffectEvent(async (response: NotificationResponse) => {
    const data = parseReminderNotificationData(
      response.notification.request.content.data
    );
    if (!data) {
      return;
    }

    if (handledResponseIdsRef.current.has(response.notification.request.identifier)) {
      clearLastNotificationResponseSafely();
      return;
    }

    handledResponseIdsRef.current.add(response.notification.request.identifier);

    try {
      await recordOpenedNotification(db, {
        eventId: data.eventId,
        notificationId: response.notification.request.identifier,
        title: response.notification.request.content.title ?? 'Reminder',
        message: response.notification.request.content.body ?? '',
        scheduledAt: data.scheduledAt,
        triggeredAt: new Date().toISOString(),
      });
      router.push(`/events/${data.eventId}`);
    } catch (error) {
      if (!isReleasedSQLiteHandleError(error)) {
        console.error(error);
      }
    } finally {
      clearLastNotificationResponseSafely();
    }
  });

  const handleLastNotificationResponse = useEffectEvent(async () => {
    const response = getLastNotificationResponseSafely();
    if (!response) {
      return;
    }

    await handleNotificationResponse(response);
  });

  useEffect(() => {
    void runSync();
  }, [runSync]);

  useEffect(() => {
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        return;
      }

      void runSync();
      void handleLastNotificationResponse();
    });

    return () => {
      appStateSubscription.remove();
    };
  }, [handleLastNotificationResponse, runSync]);

  useEffect(() => {
    const deliveredSubscription = addNotificationReceivedListener((notification) => {
      void handleDeliveredNotification(notification);
    });
    const responseSubscription = addNotificationResponseReceivedListener((response) => {
      void handleNotificationResponse(response);
    });

    void handleLastNotificationResponse();

    return () => {
      deliveredSubscription.remove();
      responseSubscription.remove();
    };
  }, [
    handleDeliveredNotification,
    handleLastNotificationResponse,
    handleNotificationResponse,
  ]);

  return null;
}
