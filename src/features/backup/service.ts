import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';
import { z } from 'zod';

import { DEFAULT_SETTINGS, SETTINGS_ROW_ID } from '../../db/bootstrap';
import { createSQLiteRepositories } from '../../db/repositories/sqlite';
import { DEFAULT_COUNTER_STYLE } from '../../lib/dates/constants';
import { normalizeCounterStyle } from '../../lib/dates/event-metrics';
import type {
  EventRecord,
  ReminderRecord,
  SettingsRecord,
} from '../events/domain/types';
import type { NotificationHistoryRecord } from '../notifications/domain/types';
import { cancelReminderNotificationsAsync } from '../../lib/notifications/service';
import {
  refreshNotificationPermissionStatus,
  repairReminderSchedules,
} from '../events/data/service';
import {
  collectStoredEventMediaForBackup,
  restoreEventMediaFromBackup,
  resolveImportedEventImageUri,
  sanitizeEventProfileImageUriForExport,
} from '../events/lib/media';
import { buildBackupZip, extractBackupZip } from './zip';

const eventSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['birthday', 'anniversary', 'custom']),
  title: z.string().min(1),
  relation: z.string().max(60).nullable().optional(),
  profileImageUri: z.string().nullable().optional(),
  anchorDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  recurrence: z.enum(['yearly', 'monthly']),
  counterStyle: z
    .enum(['auto', 'ymd_hms', 'ymd', 'dhms', 'total_days', 'hidden'])
    .optional()
    .default(DEFAULT_COUNTER_STYLE),
  notes: z.string().nullable(),
  isArchived: z.boolean(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
}).passthrough();

const reminderSchema = z.object({
  id: z.string().min(1),
  eventId: z.string().min(1),
  enabled: z.boolean(),
  daysBefore: z.number().int().min(0).max(365),
  timeLocal: z.string().regex(/^\d{2}:\d{2}$/),
  notificationId: z.string().nullable(),
  sortOrder: z.number().int().min(0),
  updatedAt: z.string().min(1),
});

const settingsSchema = z.object({
  id: z.string().min(1),
  defaultReminderTime: z.string().regex(/^\d{2}:\d{2}$/),
  defaultRemindersEnabled: z.boolean(),
  defaultReminderPresets: z.array(
    z.object({
      daysBefore: z.number().int().min(0).max(365),
      timeLocal: z.string().regex(/^\d{2}:\d{2}$/),
      sortOrder: z.number().int().min(0),
    })
  ),
  leapDayPolicy: z.enum(['march_1', 'feb_28']),
  notificationPermissionStatus: z.enum(['undetermined', 'granted', 'denied']),
  appearancePreference: z
    .enum(['system', 'light', 'dark'])
    .default(DEFAULT_SETTINGS.appearancePreference),
});

const notificationHistorySchema = z.object({
  id: z.string().min(1),
  eventId: z.string().min(1),
  notificationId: z.string().min(1),
  title: z.string().min(1),
  message: z.string(),
  scheduledAt: z.string().min(1),
  triggeredAt: z.string().min(1).nullable(),
  isRead: z.boolean(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

const backupPayloadSchema = z.object({
  version: z.literal(1),
  exportedAt: z.string().min(1),
  app: z.literal('loki-daty'),
  settings: settingsSchema,
  events: z.array(eventSchema),
  reminders: z.array(reminderSchema),
  notificationHistory: z.array(notificationHistorySchema).default([]),
});

type BackupPayload = z.infer<typeof backupPayloadSchema>;

type PickedBackup = {
  fileName: string;
  payload: BackupPayload;
};

function buildBackupFileName(exportedAt: string) {
  return `loki-daty-backup-${exportedAt.replace(/[:.]/g, '-')}.zip`;
}

function isZipBackupFile(fileName: string) {
  return fileName.trim().toLowerCase().endsWith('.zip');
}

function groupRemindersByEventId(reminders: ReminderRecord[]) {
  const grouped = new Map<string, ReminderRecord[]>();
  for (const reminder of reminders) {
    const bucket = grouped.get(reminder.eventId) ?? [];
    bucket.push(reminder);
    grouped.set(reminder.eventId, bucket);
  }

  return grouped;
}

export async function exportBackupAndShareAsync(db: SQLiteDatabase) {
  const repositories = createSQLiteRepositories(db);
  const [settings, events, reminders, notificationHistory] = await Promise.all([
    repositories.settings.get(),
    repositories.events.listAll(),
    repositories.reminders.list(),
    repositories.notificationHistory.listDelivered(),
  ]);

  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    app: 'loki-daty',
    settings: settings ?? DEFAULT_SETTINGS,
    events: events.map((event) => ({
      ...event,
      profileImageUri: sanitizeEventProfileImageUriForExport(event.profileImageUri),
    })),
    reminders,
    notificationHistory,
  };

  const backupJson = JSON.stringify(payload, null, 2);
  const mediaEntries = await collectStoredEventMediaForBackup();
  const zipBytes = buildBackupZip(backupJson, mediaEntries);

  const backupDirectory = new Directory(Paths.cache, 'backups');
  backupDirectory.create({ idempotent: true, intermediates: true });

  const fileName = buildBackupFileName(payload.exportedAt);
  const file = new File(backupDirectory, fileName);
  file.create({ intermediates: true, overwrite: true });
  file.write(zipBytes);

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      dialogTitle: 'Export Loki - Daty backup',
      mimeType: 'application/zip',
    });
  }

  return {
    fileName,
    fileUri: file.uri,
    canShare,
    eventCount: events.length,
    reminderCount: reminders.length,
  };
}

export async function pickBackupFileAsync(): Promise<PickedBackup | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [
      'application/zip',
      'application/x-zip-compressed',
      'application/json',
      'text/json',
      'text/plain',
    ],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets?.[0]) {
    return null;
  }

  const asset = result.assets[0];
  const file = new File(asset.uri);
  const zipContents = isZipBackupFile(asset.name)
    ? await readBackupZipContents(file)
    : null;
  const rawJson = zipContents?.backupJson ?? (await file.text());

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawJson);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }

  const parsedBackup = backupPayloadSchema.safeParse(parsedJson);
  if (!parsedBackup.success) {
    throw new Error('The selected file is not a valid Loki - Daty backup.');
  }

  if (zipContents) {
    await restoreEventMediaFromBackup(zipContents.mediaEntries);
  }

  return {
    fileName: asset.name,
    payload: parsedBackup.data,
  };
}

async function readBackupZipContents(file: File) {
  const zipBytes = await file.bytes();
  return extractBackupZip(zipBytes);
}

export async function importBackupAsync(
  db: SQLiteDatabase,
  pickedBackup: PickedBackup['payload']
) {
  const repositories = createSQLiteRepositories(db);
  const [currentSettings, currentReminders] = await Promise.all([
    repositories.settings.get(),
    repositories.reminders.list(),
  ]);

  await cancelReminderNotificationsAsync(currentReminders);

  const nextSettings: SettingsRecord = {
    ...pickedBackup.settings,
    id: SETTINGS_ROW_ID,
    notificationPermissionStatus:
      currentSettings?.notificationPermissionStatus ?? DEFAULT_SETTINGS.notificationPermissionStatus,
  };

  const importedEventIds = new Set(pickedBackup.events.map((event) => event.id));
  const importedReminders = pickedBackup.reminders
    .filter((reminder) => importedEventIds.has(reminder.eventId))
    .map((reminder) => ({
      ...reminder,
      notificationId: null,
    }));
  const importedNotificationHistory: NotificationHistoryRecord[] =
    pickedBackup.notificationHistory.filter(
      (record) => importedEventIds.has(record.eventId) && record.triggeredAt !== null
    );
  const remindersByEventId = groupRemindersByEventId(importedReminders);

  await db.withTransactionAsync(async () => {
    await repositories.notificationHistory.removeAll();
    await db.runAsync('DELETE FROM reminders');
    await db.runAsync('DELETE FROM events');
    await repositories.settings.save(nextSettings);

    for (const event of pickedBackup.events) {
      await repositories.events.create({
        ...event,
        relation: event.relation ?? null,
        counterStyle: normalizeCounterStyle(event.counterStyle),
        profileImageUri: resolveImportedEventImageUri(
          event.id,
          event.profileImageUri
        ),
      } as EventRecord);
    }

    for (const event of pickedBackup.events) {
      await repositories.reminders.replaceForEvent(
        event.id,
        remindersByEventId.get(event.id) ?? []
      );
    }

    for (const record of importedNotificationHistory) {
      await repositories.notificationHistory.upsert(record);
    }
  });

  await refreshNotificationPermissionStatus(db);
  const repairedCount = await repairReminderSchedules(db, {
    forceRescheduleAll: true,
  });

  return {
    eventCount: pickedBackup.events.length,
    reminderCount: importedReminders.length,
    repairedCount,
  };
}
