import type { SQLiteDatabase } from 'expo-sqlite';

import { DEFAULT_SETTINGS } from '../../../db/bootstrap';
import { createSQLiteRepositories } from '../../../db/repositories/sqlite';
import { createId } from '../../../lib/ids';
import {
  buildScheduledReminderNotificationSnapshots,
  cancelReminderNotificationsAsync,
  ensureNotificationPermissionAsync,
  getNotificationPermissionStatusAsync,
  getScheduledNotificationIdsAsync,
  scheduleReminderNotificationsAsync,
} from '../../../lib/notifications/service';
import { DEFAULT_COUNTER_STYLE } from '../../../lib/dates/constants';
import { getEventComputedValues } from '../../../lib/dates/event-metrics';
import { todayDateOnly } from '../../../lib/dates/date-only';
import {
  createReminderPresetDrafts,
  normalizeReminderPresets,
} from '../../../lib/notifications/presets';
import type { NotificationHistoryRecord } from '../../notifications/domain/types';
import { clearAllStoredEventImages, sanitizeEventProfileImageUriForExport } from '../lib/media';
import { isLegacyBlobProfileImageUri } from '../lib/media-uri';
import type {
  AppearancePreference,
  EventDetailRecord,
  EventFormData,
  EventFormValues,
  EventListItem,
  EventRecord,
  HomeBucket,
  ReminderRecord,
  ReminderPreset,
  SettingsRecord,
} from '../domain/types';

export type SaveEventResult = {
  eventId: string;
  permissionStatus: SettingsRecord['notificationPermissionStatus'];
};

export type HomeSection = {
  key: HomeBucket;
  title: string;
  items: EventListItem[];
};

export type ReminderRepairOptions = {
  forceRescheduleAll?: boolean;
};

function nowIso() {
  return new Date().toISOString();
}

function clearReminderNotificationIds(reminders: ReminderRecord[]): ReminderRecord[] {
  const updatedAt = nowIso();
  return reminders.map((reminder) => ({
    ...reminder,
    notificationId: null,
    updatedAt,
  }));
}

function createReminderRecordsFromPresets(
  eventId: string,
  presets: ReminderPreset[]
): ReminderRecord[] {
  const updatedAt = nowIso();
  return normalizeReminderPresets(presets).map((preset) => ({
    id: createId('reminder'),
    eventId,
    enabled: true,
    daysBefore: preset.daysBefore,
    timeLocal: preset.timeLocal,
    notificationId: null,
    sortOrder: preset.sortOrder,
    updatedAt,
  }));
}

async function getResolvedSettings(db: SQLiteDatabase) {
  const repositories = createSQLiteRepositories(db);
  return (await repositories.settings.get()) ?? DEFAULT_SETTINGS;
}

function createDefaultReminderRecords(
  eventId: string,
  settings: Pick<SettingsRecord, 'defaultReminderPresets'>
) {
  return createReminderRecordsFromPresets(eventId, settings.defaultReminderPresets);
}

function createReminderPresetsFromRecords(reminders: ReminderRecord[]): ReminderPreset[] {
  return reminders.map((reminder, index) => ({
    daysBefore: reminder.daysBefore,
    timeLocal: reminder.timeLocal,
    sortOrder:
      typeof reminder.sortOrder === 'number' && Number.isInteger(reminder.sortOrder)
        ? reminder.sortOrder
        : index,
  }));
}

function buildEventListItem(event: EventRecord, reminders: ReminderRecord[], leapDayPolicy: SettingsRecord['leapDayPolicy']): EventListItem {
  return {
    id: event.id,
    title: event.title,
    relation: event.relation,
    profileImageUri: event.profileImageUri,
    type: event.type,
    anchorDate: event.anchorDate,
    recurrence: event.recurrence,
    counterStyle: event.counterStyle,
    notes: event.notes,
    isArchived: event.isArchived,
    remindersEnabled: reminders.length > 0,
    reminderCount: reminders.length,
    computed: getEventComputedValues(event, todayDateOnly(), leapDayPolicy),
  };
}

function groupRemindersByEventId(reminders: ReminderRecord[]) {
  const remindersByEventId = new Map<string, ReminderRecord[]>();
  for (const reminder of reminders) {
    const bucket = remindersByEventId.get(reminder.eventId) ?? [];
    bucket.push(reminder);
    remindersByEventId.set(reminder.eventId, bucket);
  }

  return remindersByEventId;
}

function sortEventList(items: EventListItem[]) {
  return [...items].sort((left, right) => {
    const nextDateComparison = left.computed.nextOccurrenceDate.localeCompare(right.computed.nextOccurrenceDate);
    if (nextDateComparison !== 0) {
      return nextDateComparison;
    }

    return left.title.localeCompare(right.title);
  });
}

function createNotificationHistoryRecords(
  event: EventRecord,
  reminders: ReminderRecord[],
  leapDayPolicy: SettingsRecord['leapDayPolicy']
): NotificationHistoryRecord[] {
  const timestamp = nowIso();

  return buildScheduledReminderNotificationSnapshots(
    event,
    reminders,
    leapDayPolicy
  ).map((snapshot) => ({
    id: createId('notification_history'),
    eventId: snapshot.eventId,
    notificationId: snapshot.notificationId,
    title: snapshot.title,
    message: snapshot.message,
    scheduledAt: snapshot.scheduledAt,
    triggeredAt: null,
    isRead: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  }));
}

async function replacePendingNotificationHistoryForEvent(
  repositories: ReturnType<typeof createSQLiteRepositories>,
  event: EventRecord,
  reminders: ReminderRecord[],
  leapDayPolicy: SettingsRecord['leapDayPolicy']
) {
  await repositories.notificationHistory.replacePendingForEvent(
    event.id,
    createNotificationHistoryRecords(event, reminders, leapDayPolicy)
  );
}

async function persistNotificationPermissionStatus(
  db: SQLiteDatabase,
  status: SettingsRecord['notificationPermissionStatus']
) {
  const repositories = createSQLiteRepositories(db);
  const settings = await getResolvedSettings(db);
  await repositories.settings.save({
    ...settings,
    notificationPermissionStatus: status,
  });
}

async function syncRemindersForEvent(
  db: SQLiteDatabase,
  event: EventRecord,
  reminders: ReminderRecord[],
  leapDayPolicy: SettingsRecord['leapDayPolicy'],
  previousReminders: ReminderRecord[]
) {
  const repositories = createSQLiteRepositories(db);
  await cancelReminderNotificationsAsync(previousReminders);

  if (reminders.length === 0) {
    await db.withTransactionAsync(async () => {
      await repositories.reminders.replaceForEvent(event.id, []);
      await replacePendingNotificationHistoryForEvent(
        repositories,
        event,
        [],
        leapDayPolicy
      );
    });
    return 'undetermined' as const;
  }

  const permissionStatus = await ensureNotificationPermissionAsync();
  await persistNotificationPermissionStatus(db, permissionStatus);

  if (permissionStatus !== 'granted') {
    await db.withTransactionAsync(async () => {
      await repositories.reminders.replaceForEvent(
        event.id,
        reminders.map((reminder) => ({ ...reminder, notificationId: null }))
      );
      await replacePendingNotificationHistoryForEvent(
        repositories,
        event,
        [],
        leapDayPolicy
      );
    });
    return permissionStatus;
  }

  const scheduledReminders = await scheduleReminderNotificationsAsync(
    event,
    reminders,
    leapDayPolicy
  );
  await db.withTransactionAsync(async () => {
    await repositories.reminders.replaceForEvent(event.id, scheduledReminders);
    await replacePendingNotificationHistoryForEvent(
      repositories,
      event,
      scheduledReminders,
      leapDayPolicy
    );
  });
  return permissionStatus;
}

export async function listEventItems(db: SQLiteDatabase) {
  const repositories = createSQLiteRepositories(db);
  const settings = await getResolvedSettings(db);
  const [events, reminders] = await Promise.all([
    repositories.events.list(),
    repositories.reminders.list(),
  ]);

  const remindersByEventId = groupRemindersByEventId(reminders);

  return sortEventList(
    events.map((event) => buildEventListItem(event, remindersByEventId.get(event.id) ?? [], settings.leapDayPolicy))
  );
}

export async function listArchivedEventItems(db: SQLiteDatabase) {
  const repositories = createSQLiteRepositories(db);
  const settings = await getResolvedSettings(db);
  const [events, reminders] = await Promise.all([
    repositories.events.listArchived(),
    repositories.reminders.list(),
  ]);

  const remindersByEventId = groupRemindersByEventId(reminders);

  return sortEventList(
    events.map((event) =>
      buildEventListItem(event, remindersByEventId.get(event.id) ?? [], settings.leapDayPolicy)
    )
  );
}

export async function getHomeSections(db: SQLiteDatabase): Promise<HomeSection[]> {
  const items = await listEventItems(db);

  return [
    { key: 'today', title: 'Today', items: items.filter((item) => item.computed.homeBucket === 'today') },
    { key: 'this_week', title: 'This Week', items: items.filter((item) => item.computed.homeBucket === 'this_week') },
    { key: 'this_month', title: 'This Month', items: items.filter((item) => item.computed.homeBucket === 'this_month') },
    { key: 'upcoming', title: 'Upcoming', items: items.filter((item) => item.computed.homeBucket === 'upcoming') },
  ];
}

export async function getEventDetail(db: SQLiteDatabase, eventId: string): Promise<EventDetailRecord | null> {
  const repositories = createSQLiteRepositories(db);
  const settings = await getResolvedSettings(db);
  const [event, reminders] = await Promise.all([
    repositories.events.getById(eventId),
    repositories.reminders.listByEventId(eventId),
  ]);

  if (!event) {
    return null;
  }

  return {
    event,
    reminders,
    remindersEnabled: reminders.length > 0,
    computed: getEventComputedValues(event, todayDateOnly(), settings.leapDayPolicy),
  };
}

export async function getEventFormValues(db: SQLiteDatabase, eventId: string): Promise<EventFormValues | null> {
  const [detail, settings] = await Promise.all([
    getEventDetail(db, eventId),
    getResolvedSettings(db),
  ]);
  if (!detail) {
    return null;
  }

  const reminderPresets = detail.remindersEnabled
    ? createReminderPresetsFromRecords(detail.reminders)
    : settings.defaultReminderPresets;

  return {
    title: detail.event.title,
    relation: detail.event.relation ?? '',
    type: detail.event.type,
    anchorDate: detail.event.anchorDate,
    notes: detail.event.notes ?? '',
    repeatMonthly: detail.event.recurrence === 'monthly',
    counterStyle: detail.event.counterStyle,
    remindersEnabled: detail.remindersEnabled,
    reminderPresets: createReminderPresetDrafts(reminderPresets),
  };
}

export function getDefaultEventFormValues(
  settings: Pick<SettingsRecord, 'defaultRemindersEnabled' | 'defaultReminderPresets'> = DEFAULT_SETTINGS
): EventFormValues {
  return {
    title: '',
    relation: '',
    type: 'birthday',
    anchorDate: '',
    notes: '',
    repeatMonthly: false,
    counterStyle: DEFAULT_COUNTER_STYLE,
    remindersEnabled: settings.defaultRemindersEnabled,
    reminderPresets: createReminderPresetDrafts(settings.defaultReminderPresets),
  };
}

export async function createEventFromForm(
  db: SQLiteDatabase,
  values: EventFormData
): Promise<SaveEventResult> {
  const repositories = createSQLiteRepositories(db);
  const settings = await getResolvedSettings(db);
  const timestamp = nowIso();
  const eventId = createId('event');

  const event: EventRecord = {
    id: eventId,
    title: values.title.trim(),
    relation: values.relation.trim() || null,
    profileImageUri: null,
    type: values.type,
    anchorDate: values.anchorDate,
    recurrence: values.type !== 'birthday' && values.repeatMonthly ? 'monthly' : 'yearly',
    counterStyle: values.counterStyle,
    notes: values.notes.trim() || null,
    isArchived: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  const reminders = values.remindersEnabled
    ? createReminderRecordsFromPresets(eventId, values.reminderPresets)
    : [];
  await db.withTransactionAsync(async () => {
    await repositories.events.create(event);
    await repositories.reminders.replaceForEvent(eventId, reminders);
  });

  const permissionStatus = await syncRemindersForEvent(
    db,
    event,
    reminders,
    settings.leapDayPolicy,
    []
  );
  return { eventId, permissionStatus };
}

export async function updateEventProfileImage(
  db: SQLiteDatabase,
  eventId: string,
  profileImageUri: string | null
) {
  const repositories = createSQLiteRepositories(db);
  const existing = await repositories.events.getById(eventId);

  if (!existing) {
    return null;
  }

  const nextEvent: EventRecord = {
    ...existing,
    profileImageUri: sanitizeEventProfileImageUriForExport(profileImageUri),
    updatedAt: nowIso(),
  };

  await repositories.events.update(nextEvent);
  return getEventDetail(db, eventId);
}

export async function repairStaleProfileImageUris(db: SQLiteDatabase) {
  const repositories = createSQLiteRepositories(db);
  const events = await repositories.events.listAll();
  let repairedCount = 0;

  for (const event of events) {
    if (!event.profileImageUri || !isLegacyBlobProfileImageUri(event.profileImageUri)) {
      continue;
    }

    await repositories.events.update({
      ...event,
      profileImageUri: null,
      updatedAt: nowIso(),
    });
    repairedCount += 1;
  }

  return repairedCount;
}

export async function updateEventFromForm(
  db: SQLiteDatabase,
  eventId: string,
  values: EventFormData
): Promise<SaveEventResult | null> {
  const repositories = createSQLiteRepositories(db);
  const settings = await getResolvedSettings(db);
  const existing = await repositories.events.getById(eventId);

  if (!existing) {
    return null;
  }

  const event: EventRecord = {
    ...existing,
    title: values.title.trim(),
    relation: values.relation.trim() || null,
    type: values.type,
    anchorDate: values.anchorDate,
    recurrence: values.type !== 'birthday' && values.repeatMonthly ? 'monthly' : 'yearly',
    counterStyle: values.counterStyle,
    notes: values.notes.trim() || null,
    updatedAt: nowIso(),
  };

  const existingReminders = await repositories.reminders.listByEventId(eventId);
  const reminders = values.remindersEnabled
    ? createReminderRecordsFromPresets(eventId, values.reminderPresets)
    : [];

  if (existing.isArchived) {
    await db.withTransactionAsync(async () => {
      await repositories.events.update(event);
      await repositories.reminders.replaceForEvent(
        eventId,
        clearReminderNotificationIds(reminders)
      );
      await replacePendingNotificationHistoryForEvent(
        repositories,
        event,
        [],
        settings.leapDayPolicy
      );
    });

    return {
      eventId,
      permissionStatus: settings.notificationPermissionStatus,
    };
  }

  await db.withTransactionAsync(async () => {
    await repositories.events.update(event);
    await repositories.reminders.replaceForEvent(eventId, reminders);
  });

  const permissionStatus = await syncRemindersForEvent(
    db,
    event,
    reminders,
    settings.leapDayPolicy,
    existingReminders
  );
  return { eventId, permissionStatus };
}

export async function deleteEvent(db: SQLiteDatabase, eventId: string) {
  const repositories = createSQLiteRepositories(db);
  const reminders = await repositories.reminders.listByEventId(eventId);
  await cancelReminderNotificationsAsync(reminders);
  await db.withTransactionAsync(async () => {
    await repositories.reminders.removeByEventId(eventId);
    await repositories.notificationHistory.removeByEventId(eventId);
    await repositories.events.remove(eventId);
  });

  try {
    await clearAllStoredEventImages(eventId);
  } catch (error) {
    console.error(error);
  }
}

export async function archiveEvent(db: SQLiteDatabase, eventId: string) {
  const repositories = createSQLiteRepositories(db);
  const event = await repositories.events.getById(eventId);

  if (!event) {
    return false;
  }

  const reminders = await repositories.reminders.listByEventId(eventId);
  await cancelReminderNotificationsAsync(reminders);

  await db.withTransactionAsync(async () => {
    await repositories.events.update({
      ...event,
      isArchived: true,
      updatedAt: nowIso(),
    });
    await repositories.reminders.replaceForEvent(
      eventId,
      clearReminderNotificationIds(reminders)
    );
    await repositories.notificationHistory.replacePendingForEvent(eventId, []);
  });

  return true;
}

export async function restoreEvent(
  db: SQLiteDatabase,
  eventId: string
): Promise<SaveEventResult | null> {
  const repositories = createSQLiteRepositories(db);
  const settings = await getResolvedSettings(db);
  const event = await repositories.events.getById(eventId);

  if (!event) {
    return null;
  }

  const reminders = await repositories.reminders.listByEventId(eventId);
  const restoredEvent: EventRecord = {
    ...event,
    isArchived: false,
    updatedAt: nowIso(),
  };

  await repositories.events.update(restoredEvent);

  if (reminders.length === 0) {
    await repositories.notificationHistory.replacePendingForEvent(eventId, []);
    return {
      eventId,
      permissionStatus: settings.notificationPermissionStatus,
    };
  }

  const permissionStatus = await syncRemindersForEvent(
    db,
    restoredEvent,
    clearReminderNotificationIds(reminders),
    settings.leapDayPolicy,
    reminders
  );

  return { eventId, permissionStatus };
}

export async function refreshNotificationPermissionStatus(db: SQLiteDatabase) {
  const status = await getNotificationPermissionStatusAsync();
  await persistNotificationPermissionStatus(db, status);
  return status;
}

export async function getSettingsSnapshot(db: SQLiteDatabase) {
  return getResolvedSettings(db);
}

export async function updateReminderDefaults(
  db: SQLiteDatabase,
  options: {
    defaultRemindersEnabled: boolean;
    reminderPresets: ReminderPreset[];
  }
) {
  const repositories = createSQLiteRepositories(db);
  const current = await getResolvedSettings(db);
  const nextPresets = normalizeReminderPresets(options.reminderPresets);

  await repositories.settings.save({
    ...current,
    defaultReminderTime: nextPresets[0]?.timeLocal ?? current.defaultReminderTime,
    defaultRemindersEnabled: options.defaultRemindersEnabled,
    defaultReminderPresets: nextPresets,
  });

  return getResolvedSettings(db);
}

export async function updateLeapDayPolicy(
  db: SQLiteDatabase,
  leapDayPolicy: SettingsRecord['leapDayPolicy']
) {
  const repositories = createSQLiteRepositories(db);
  const current = await getResolvedSettings(db);

  await repositories.settings.save({
    ...current,
    leapDayPolicy,
  });

  await repairReminderSchedules(db, { forceRescheduleAll: true });
  return getResolvedSettings(db);
}

export async function updateAppearancePreference(
  db: SQLiteDatabase,
  appearancePreference: AppearancePreference
) {
  const repositories = createSQLiteRepositories(db);
  const current = await getResolvedSettings(db);

  await repositories.settings.save({
    ...current,
    appearancePreference,
  });

  return getResolvedSettings(db);
}

export async function applyReminderDefaultsToExistingEvents(db: SQLiteDatabase) {
  const repositories = createSQLiteRepositories(db);
  const settings = await getResolvedSettings(db);
  const [events, reminders] = await Promise.all([
    repositories.events.list(),
    repositories.reminders.list(),
  ]);
  const remindersByEventId = groupRemindersByEventId(reminders);

  let updatedCount = 0;
  let permissionStatus = settings.notificationPermissionStatus;

  for (const event of events) {
    const existingReminders = remindersByEventId.get(event.id) ?? [];
    if (existingReminders.length === 0) {
      continue;
    }

    permissionStatus = await syncRemindersForEvent(
      db,
      event,
      createDefaultReminderRecords(event.id, settings),
      settings.leapDayPolicy,
      existingReminders
    );
    updatedCount += 1;
  }

  return { updatedCount, permissionStatus };
}

export async function repairReminderSchedules(
  db: SQLiteDatabase,
  options: ReminderRepairOptions = {}
) {
  const repositories = createSQLiteRepositories(db);
  const settings = await getResolvedSettings(db);
  const permissionStatus = await getNotificationPermissionStatusAsync();

  await persistNotificationPermissionStatus(db, permissionStatus);

  const [events, reminders] = await Promise.all([
    repositories.events.list(),
    repositories.reminders.list(),
  ]);
  const remindersByEventId = groupRemindersByEventId(reminders);

  if (permissionStatus !== 'granted') {
    for (const event of events) {
      const eventReminders = remindersByEventId.get(event.id) ?? [];
      if (eventReminders.length > 0) {
        await cancelReminderNotificationsAsync(eventReminders);
      }

      await db.withTransactionAsync(async () => {
        if (eventReminders.length > 0) {
          await repositories.reminders.replaceForEvent(
            event.id,
            eventReminders.map((reminder) => ({
              ...reminder,
              notificationId: null,
              updatedAt: nowIso(),
            }))
          );
        }
        await repositories.notificationHistory.replacePendingForEvent(event.id, []);
      });
    }

    return 0;
  }

  const scheduledIds = options.forceRescheduleAll ? new Set<string>() : await getScheduledNotificationIdsAsync();
  let repairedCount = 0;

  for (const event of events) {
    const eventReminders = remindersByEventId.get(event.id) ?? [];
    if (eventReminders.length === 0) {
      await repositories.notificationHistory.replacePendingForEvent(event.id, []);
      continue;
    }

    const needsRepair =
      options.forceRescheduleAll === true ||
      eventReminders.some(
        (reminder) => !reminder.notificationId || !scheduledIds.has(reminder.notificationId)
      );

    if (!needsRepair) {
      await replacePendingNotificationHistoryForEvent(
        repositories,
        event,
        eventReminders,
        settings.leapDayPolicy
      );
      continue;
    }

    await cancelReminderNotificationsAsync(eventReminders);
    const rescheduledReminders = await scheduleReminderNotificationsAsync(
      event,
      eventReminders.map((reminder) => ({
        ...reminder,
        notificationId: null,
        updatedAt: nowIso(),
      })),
      settings.leapDayPolicy
    );
    await db.withTransactionAsync(async () => {
      await repositories.reminders.replaceForEvent(event.id, rescheduledReminders);
      await replacePendingNotificationHistoryForEvent(
        repositories,
        event,
        rescheduledReminders,
        settings.leapDayPolicy
      );
    });
    repairedCount += 1;
  }

  return repairedCount;
}
