import { Platform } from 'react-native';
import { AndroidImportance } from 'expo-notifications/build/NotificationChannelManager.types';
import {
  getPermissionsAsync,
  requestPermissionsAsync,
} from 'expo-notifications/build/NotificationPermissions';
import { setNotificationHandler } from 'expo-notifications/build/NotificationsHandler';
import { SchedulableTriggerInputTypes } from 'expo-notifications/build/Notifications.types';
import { cancelScheduledNotificationAsync } from 'expo-notifications/build/cancelScheduledNotificationAsync';
import { getAllScheduledNotificationsAsync } from 'expo-notifications/build/getAllScheduledNotificationsAsync';
import { scheduleNotificationAsync } from 'expo-notifications/build/scheduleNotificationAsync';
import { setNotificationChannelAsync } from 'expo-notifications/build/setNotificationChannelAsync';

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

let notificationHandlerConfigured = false;
let notificationChannelPrepared = false;
let notificationChannelUnavailable = false;

export type ReminderNotificationData = {
  kind: 'event_reminder';
  eventId: string;
  scheduledAt: string;
};

export type ScheduledReminderNotificationSnapshot = {
  eventId: string;
  notificationId: string;
  title: string;
  message: string;
  scheduledAt: string;
};

function toPermissionStatus(
  permissions: Partial<{
    status: string;
    granted: boolean;
    canAskAgain: boolean;
  }>
): PermissionStatus {
  if (permissions.granted) {
    return 'granted';
  }

  if (permissions.canAskAgain === false || permissions.status === 'denied') {
    return 'denied';
  }

  return 'undetermined';
}

export async function prepareNotificationRuntimeAsync() {
  if (!notificationHandlerConfigured) {
    // Avoid importing the package root in Expo Go on Android. SDK 55's root entry
    // eagerly wires push-token listeners there, which crashes before local APIs run.
    setNotificationHandler({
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

  if (notificationChannelPrepared || notificationChannelUnavailable) {
    return;
  }

  try {
    await setNotificationChannelAsync('default', {
      name: 'Default',
      importance: AndroidImportance.DEFAULT,
    });
    notificationChannelPrepared = true;
  } catch {
    // Some Android runtimes, including certain Expo Go builds, expose the API
    // but fail native channel creation. Continue without hard-failing the app.
    notificationChannelUnavailable = true;
  }
}

export async function getNotificationPermissionStatusAsync() {
  try {
    const permissions = await getPermissionsAsync();
    return toPermissionStatus(permissions);
  } catch {
    return 'undetermined';
  }
}

export async function getScheduledNotificationIdsAsync() {
  try {
    const scheduledNotifications = await getAllScheduledNotificationsAsync();
    return new Set(scheduledNotifications.map((notification) => notification.identifier));
  } catch {
    return new Set<string>();
  }
}

export async function ensureNotificationPermissionAsync() {
  await prepareNotificationRuntimeAsync();
  let currentStatus: PermissionStatus = 'undetermined';

  try {
    const current = await getPermissionsAsync();
    currentStatus = toPermissionStatus(current);
  } catch {
    return 'undetermined' as const;
  }

  if (currentStatus === 'granted') {
    return 'granted' as const;
  }

  try {
    const requested = await requestPermissionsAsync();
    return toPermissionStatus(requested);
  } catch {
    return 'undetermined' as const;
  }
}

export async function cancelReminderNotificationsAsync(reminders: ReminderRecord[]) {
  try {
    await Promise.all(
      reminders
        .map((reminder) => reminder.notificationId)
        .filter((value): value is string => Boolean(value))
        .map((notificationId) => cancelScheduledNotificationAsync(notificationId))
    );
  } catch {
    // Ignore cancellation failures on runtimes that do not expose local notifications.
  }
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

function resolveReminderSchedule(
  event: EventRecord,
  reminder: ReminderRecord,
  leapDayPolicy: 'march_1' | 'feb_28',
  referenceTime: Date
) {
  let occurrenceDate = getNextOccurrenceDate(event, todayDateOnly(), leapDayPolicy);
  let triggerDate = buildReminderTriggerDate(occurrenceDate, reminder);

  if (triggerDate <= referenceTime) {
    occurrenceDate = getNextOccurrenceDate(
      event,
      shiftDateOnly(occurrenceDate, 1),
      leapDayPolicy
    );
    triggerDate = buildReminderTriggerDate(occurrenceDate, reminder);
  }

  if (triggerDate <= referenceTime) {
    return null;
  }

  return {
    occurrenceDate,
    triggerDate,
  };
}

function buildReminderNotificationData(
  eventId: string,
  scheduledAt: string
): ReminderNotificationData {
  return {
    kind: 'event_reminder',
    eventId,
    scheduledAt,
  };
}

export function parseReminderNotificationData(
  value: unknown
): ReminderNotificationData | null {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const candidate = value as Partial<ReminderNotificationData>;
  if (
    candidate.kind !== 'event_reminder' ||
    typeof candidate.eventId !== 'string' ||
    typeof candidate.scheduledAt !== 'string'
  ) {
    return null;
  }

  return {
    kind: candidate.kind,
    eventId: candidate.eventId,
    scheduledAt: candidate.scheduledAt,
  };
}

export function buildScheduledReminderNotificationSnapshots(
  event: EventRecord,
  reminders: ReminderRecord[],
  leapDayPolicy: 'march_1' | 'feb_28'
): ScheduledReminderNotificationSnapshot[] {
  const referenceTime = new Date();

  return reminders.flatMap((reminder) => {
    if (!reminder.notificationId) {
      return [];
    }

    const schedule = resolveReminderSchedule(event, reminder, leapDayPolicy, referenceTime);
    if (!schedule) {
      return [];
    }

    return [
      {
        eventId: event.id,
        notificationId: reminder.notificationId,
        title: buildNotificationTitle(event),
        message: buildNotificationBody(event, schedule.occurrenceDate, reminder),
        scheduledAt: schedule.triggerDate.toISOString(),
      },
    ];
  });
}

export async function scheduleReminderNotificationsAsync(
  event: EventRecord,
  reminders: ReminderRecord[],
  leapDayPolicy: 'march_1' | 'feb_28'
) {
  await prepareNotificationRuntimeAsync();

  const now = new Date();
  const scheduled: ReminderRecord[] = [];

  for (const reminder of reminders) {
    const schedule = resolveReminderSchedule(event, reminder, leapDayPolicy, now);

    if (!schedule) {
      scheduled.push({ ...reminder, notificationId: null });
      continue;
    }

    const title = buildNotificationTitle(event);
    const message = buildNotificationBody(event, schedule.occurrenceDate, reminder);
    const scheduledAt = schedule.triggerDate.toISOString();

    let notificationId: string | null = null;
    try {
      notificationId = await scheduleNotificationAsync({
        content: {
          title,
          body: message,
          data: buildReminderNotificationData(event.id, scheduledAt),
          sound: true,
        },
        trigger: {
          type: SchedulableTriggerInputTypes.DATE,
          date: schedule.triggerDate,
          ...(Platform.OS === 'android' ? { channelId: 'default' } : {}),
        },
      });
    } catch {
      notificationId = null;
    }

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
