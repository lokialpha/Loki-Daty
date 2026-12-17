import { useEffect, useRef } from 'react';

import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffectEvent } from 'react';
import { AppState } from 'react-native';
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
import { opensCelebrationCard } from '../../lib/notifications/reminder-destination';
import { parseCapsuleNotification, syncCapsuleNotifications } from '../capsules/notifications';
import {
  getEventDetail,
  repairReminderSchedules,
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
const syncListeners = new Set<() => void>();

export function subscribeRuntimeSync(listener: () => void) {
  syncListeners.add(listener);
  return () => { syncListeners.delete(listener); };
}

function runRuntimeSync(db: ReturnType<typeof useSQLiteContext>) {
  if (!runtimeSyncPromise) {
    runtimeSyncPromise = (async () => {
      await prepareNotificationRuntimeAsync();
      await refreshNotificationPermissionStatus(db);
      await repairReminderSchedules(db);
      syncListeners.forEach((listener) => listener());
      await syncCapsuleNotifications(db);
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
    const request = response.notification.request;
    const capsuleId = parseCapsuleNotification(request.content.data);
    if (capsuleId) {
      clearLastNotificationResponseSafely();
      if (!handledResponseIdsRef.current.has(request.identifier)) {
        handledResponseIdsRef.current.add(request.identifier);
        router.push({ pathname: '/capsules', params: { capsuleId } });
      }
      return;
    }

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
      const detail = await getEventDetail(db, data.eventId);
      if (!detail) return;

      const showCard = opensCelebrationCard(data.scheduledAt, detail.computed.nextOccurrenceDate, detail.event.isArchived);
      router.push({
        pathname: showCard ? '/events/[eventId]/share' : '/events/[eventId]',
        params: { eventId: data.eventId },
      });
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
