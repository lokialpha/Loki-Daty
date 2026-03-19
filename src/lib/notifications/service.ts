import Constants from 'expo-constants';
import { Platform } from 'react-native';

import type {
  EventRecord,
  PermissionStatus,
  ReminderRecord,
} from '../../features/events/domain/types';
import {
  combineDateAndTime,
  formatDisplayDate,
  shiftDateOnly,
  todayDateOnly,
} from '../dates/date-only';
import { getNextOccurrenceDate } from '../dates/event-metrics';

type NotificationsModule = typeof import('expo-notifications');

let notificationsModulePromise: Promise<NotificationsModule | null> | null = null;
let notificationHandlerConfigured = false;

function isExpoGo() {
  return Constants.executionEnvironment === 'storeClient';
}

async function getNotificationsModule() {
  if (isExpoGo()) {
    return null;
  }

  if (!notificationsModulePromise) {
    notificationsModulePromise = import('expo-notifications');
  }

  return notificationsModulePromise;
}

function toPermissionStatus(value: string): PermissionStatus {
  if (value === 'granted') {
    return 'granted';
  }

  if (value === 'denied') {
    return 'denied';
  }

  return 'undetermined';
}

export async function prepareNotificationRuntimeAsync() {
  const Notifications = await getNotificationsModule();
  if (!Notifications) {
    return;
  }

  if (!notificationHandlerConfigured) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
    notificationHandlerConfigured = true;
  }

  if (Platform.OS !== 'android') {
    return;
  }

  await Notifications.setNotificationChannelAsync('default', {
    name: 'Default',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

export async function getNotificationPermissionStatusAsync() {
  const Notifications = await getNotificationsModule();
  if (!Notifications) {
    return 'undetermined';
  }

  const permissions = await Notifications.getPermissionsAsync();
  return toPermissionStatus(permissions.status);
}

export async function getScheduledNotificationIdsAsync() {
  const Notifications = await getNotificationsModule();
  if (!Notifications) {
    return new Set<string>();
  }

  const scheduledNotifications = await Notifications.getAllScheduledNotificationsAsync();
  return new Set(scheduledNotifications.map((notification) => notification.identifier));
}

export async function ensureNotificationPermissionAsync() {
  const Notifications = await getNotificationsModule();
  if (!Notifications) {
    return 'denied' as const;
  }

  const current = await Notifications.getPermissionsAsync();
  if (current.status === 'granted') {
    return 'granted' as const;
  }

  const requested = await Notifications.requestPermissionsAsync();
  return toPermissionStatus(requested.status);
}

export async function cancelReminderNotificationsAsync(reminders: ReminderRecord[]) {
  const Notifications = await getNotificationsModule();
  if (!Notifications) {
    return;
  }

  await Promise.all(
    reminders
      .map((reminder) => reminder.notificationId)
      .filter((value): value is string => Boolean(value))
      .map((notificationId) => Notifications.cancelScheduledNotificationAsync(notificationId))
  );
}

function buildNotificationTitle(event: EventRecord) {
  if (event.type === 'birthday') {
    return `Birthday reminder: ${event.title}`;
  }

  if (event.type === 'anniversary') {
    return `Anniversary reminder: ${event.title}`;
  }

  return `Event reminder: ${event.title}`;
}

function buildNotificationBody(
  event: EventRecord,
  nextOccurrenceDate: string,
  reminder: ReminderRecord
) {
  const dateLabel = formatDisplayDate(nextOccurrenceDate);

  if (reminder.daysBefore === 0) {
    return `${event.title} is today, on ${dateLabel}.`;
  }

  return `${event.title} is in ${reminder.daysBefore} day${reminder.daysBefore === 1 ? '' : 's'}, on ${dateLabel}.`;
}

export async function scheduleReminderNotificationsAsync(
  event: EventRecord,
  reminders: ReminderRecord[],
  leapDayPolicy: 'march_1' | 'feb_28'
) {
  const Notifications = await getNotificationsModule();
  if (!Notifications) {
    return reminders.map((reminder) => ({
      ...reminder,
      notificationId: null,
    }));
  }

  const now = new Date();
  const scheduled: ReminderRecord[] = [];

  for (const reminder of reminders) {
    let occurrence = getNextOccurrenceDate(event, todayDateOnly(), leapDayPolicy);
    let triggerDate = buildReminderTriggerDate(occurrence, reminder);

    if (triggerDate <= now) {
      const nextOccurrence = getNextOccurrenceDate(
        event,
        shiftDateOnly(occurrence, 1),
        leapDayPolicy
      );
      occurrence = nextOccurrence;
      triggerDate = buildReminderTriggerDate(occurrence, reminder);
    }

    if (triggerDate <= now) {
      scheduled.push({ ...reminder, notificationId: null });
      continue;
    }

    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: buildNotificationTitle(event),
        body: buildNotificationBody(event, occurrence, reminder),
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
      },
    });

    scheduled.push({
      ...reminder,
      notificationId,
    });
  }

  return scheduled;
}

function buildReminderTriggerDate(nextOccurrenceDate: string, reminder: ReminderRecord) {
  return combineDateAndTime(
    shiftDateOnly(nextOccurrenceDate, reminder.daysBefore * -1),
    reminder.timeLocal
  );
}
