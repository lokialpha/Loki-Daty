import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { DEFAULT_SETTINGS, SETTINGS_ROW_ID } from '../../db/bootstrap';
import { createSQLiteRepositories } from '../../db/repositories/sqlite';
import { createId } from '../../lib/ids';
import { cancelReminderNotificationsAsync } from '../../lib/notifications/service';
import { repairReminderSchedules } from '../events/data/service';
import { capsuleExtension, capsuleMediaPath, type Capsule } from '../capsules/model';
import { syncCapsuleNotifications } from '../capsules/notifications';
import { allocateCapsuleFile, capsuleFile, deleteCapsuleFile, insertCapsule, listCapsulesForBackup } from '../capsules/storage';
import type { ReminderRecord, SettingsRecord } from '../events/domain/types';
import {
  type BackupContents,
  type BackupPayload,
  findArchivedProfile,
  isProfileImageName,
  MAX_BACKUP_BYTES,
  readBackup,
  writeBackup,
} from './format';

function getLocalProfile(eventId: string, uri: string | null | undefined) {
  if (Platform.OS === 'web' || !uri || !/^[A-Za-z0-9_-]+$/.test(eventId)) return null;
  const name = uri.split('/').pop() ?? '';
  if (!isProfileImageName(name)) return null;
  const file = new File(Paths.document, 'event-media', eventId, name);
  return file.uri === uri && file.exists ? file : null;
}

export async function exportBackupAndShareAsync(db: SQLiteDatabase) {
  const repositories = createSQLiteRepositories(db);
  const [settings, events, reminders, notificationHistory, capsules] = await Promise.all([
    repositories.settings.get(),
    repositories.events.listAll(),
    repositories.reminders.list(),
    repositories.notificationHistory.listDelivered(),
    listCapsulesForBackup(db),
  ]);
  const media = new Map<string, Uint8Array>();
  let mediaSize = 0;
  const portableEvents: BackupPayload['events'] = [];
  for (const event of events) {
    const image = getLocalProfile(event.id, event.profileImageUri);
    const path = image ? 'event-media/' + event.id + '/' + image.name : null;
    if (image && path) {
      mediaSize += image.size;
      if (mediaSize > MAX_BACKUP_BYTES) throw new Error('The backup is larger than 64 MB.');
      media.set(path, await image.bytes());
    }
    portableEvents.push({ ...event, profileImageUri: path });
  }
  for (const capsule of capsules) {
    for (const kind of ['photo', 'audio'] as const) {
      const name = capsule[kind];
      if (!name) continue;
      const file = capsuleFile(capsule.id, name, kind);
      if (!file?.exists) throw new Error('A capsule attachment is missing.');
      mediaSize += file.size;
      if (mediaSize > MAX_BACKUP_BYTES) throw new Error('The backup is larger than 64 MB.');
      media.set(capsuleMediaPath(capsule.id, name), await file.bytes());
    }
  }
  const exportedAt = new Date().toISOString();
  const contents = writeBackup({
    version: 1,
    exportedAt,
    app: 'loki-daty',
    settings: settings ?? DEFAULT_SETTINGS,
    events: portableEvents,
    reminders,
    notificationHistory,
    capsules,
  }, media);
  const folder = new Directory(Paths.cache, 'backups');
  folder.create({ idempotent: true, intermediates: true });
  const fileName = 'loki-daty-backup-' + exportedAt.replace(/[:.]/g, '-') + '.zip';
  const file = new File(folder, fileName);
  file.create({ overwrite: true });
  file.write(contents);

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      dialogTitle: 'Export Loki - Daty backup',
      mimeType: 'application/zip',
    });
  }
  return { fileName, fileUri: file.uri, canShare, eventCount: events.length, capsuleCount: capsules.length };
}

export async function pickBackupFileAsync() {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/zip', 'application/x-zip-compressed', 'application/json', 'text/json', 'text/plain', 'application/octet-stream'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  const asset = result.assets?.[0];
  if (result.canceled || !asset) return null;
  const file = asset.file ?? new File(asset.uri);
  if (file.size > MAX_BACKUP_BYTES) throw new Error('The backup is larger than 64 MB.');
  const bytes = file instanceof File ? await file.bytes() : new Uint8Array(await file.arrayBuffer());
  return { fileName: asset.name, ...readBackup(bytes) };
}

export async function importBackupAsync(db: SQLiteDatabase, { payload, media }: BackupContents) {
  const repositories = createSQLiteRepositories(db);
  const [currentSettings, currentReminders] = await Promise.all([
    repositories.settings.get(),
    repositories.reminders.list(),
  ]);
  const nextSettings: SettingsRecord = {
    ...payload.settings,
    id: SETTINGS_ROW_ID,
    notificationPermissionStatus:
      currentSettings?.notificationPermissionStatus ?? DEFAULT_SETTINGS.notificationPermissionStatus,
  };
  const eventIds = new Set(payload.events.map((event) => event.id));
  const remindersByEvent = new Map<string, ReminderRecord[]>();
  let reminderCount = 0;
  for (const reminder of payload.reminders) {
    if (!eventIds.has(reminder.eventId)) continue;
    const entries = remindersByEvent.get(reminder.eventId) ?? [];
    entries.push({ ...reminder, notificationId: null });
    remindersByEvent.set(reminder.eventId, entries);
    reminderCount += 1;
  }
  const delivered = payload.notificationHistory.filter((record) =>
    eventIds.has(record.eventId) && record.triggeredAt !== null
  );

  // Write each imported photo under a new name, so a failed restore cannot overwrite a current photo.
  const staged: File[] = [];
  const photos = new Map<string, string>();
  const restoredCapsules: Capsule[] = [];
  const previousCapsules = payload.capsules === undefined ? [] : await listCapsulesForBackup(db);
  try {
    for (const event of payload.events) {
      const archived = findArchivedProfile(media, event.id, event.profileImageUri);
      if (archived && Platform.OS !== 'web') {
        const [path, bytes] = archived;
        const directory = new Directory(Paths.document, 'event-media', event.id);
        directory.create({ intermediates: true, idempotent: true });
        const extension = path.slice(path.lastIndexOf('.')).toLowerCase();
        const file = new File(directory, 'profile-' + createId('backup') + extension);
        file.create();
        staged.push(file);
        file.write(bytes);
        photos.set(event.id, file.uri);
      } else if (media.size === 0) {
        const image = getLocalProfile(event.id, event.profileImageUri);
        if (image) photos.set(event.id, image.uri);
      }
    }
    for (const capsule of payload.capsules ?? []) {
      const restored = { ...capsule };
      for (const kind of ['photo', 'audio'] as const) {
        const name = capsule[kind];
        if (!name) continue;
        const bytes = media.get(capsuleMediaPath(capsule.id, name));
        const extension = capsuleExtension(name, kind);
        if (!bytes || !extension) throw new Error('A capsule attachment is missing or invalid.');
        const file = allocateCapsuleFile(capsule.id, kind, extension);
        file.create();
        staged.push(file);
        file.write(bytes);
        restored[kind] = file.name;
      }
      restoredCapsules.push(restored);
    }
    const replace = async (connection: SQLiteDatabase) => {
      const target = createSQLiteRepositories(connection);
      await target.notificationHistory.removeAll();
      await connection.runAsync('DELETE FROM reminders');
      await connection.runAsync('DELETE FROM events');
      await target.settings.save(nextSettings);
      for (const event of payload.events) {
        await target.events.create({
          ...event,
          relation: event.relation ?? null,
          profileImageUri: photos.get(event.id) ?? null,
        });
        await target.reminders.replaceForEvent(event.id, remindersByEvent.get(event.id) ?? []);
      }
      for (const record of delivered) {
        await target.notificationHistory.upsert(record);
      }
      if (payload.capsules !== undefined) {
        await connection.runAsync('DELETE FROM time_capsules');
        for (const capsule of restoredCapsules) await insertCapsule(connection, capsule);
      }
    };
    if (Platform.OS === 'web') {
      await db.withTransactionAsync(() => replace(db));
    } else {
      await db.withExclusiveTransactionAsync(replace);
    }
  } catch (error) {
    for (const file of staged) {
      try {
        file.delete();
      } catch (cleanupError) {
        console.warn('Could not remove staged backup photo', cleanupError);
      }
    }
    throw error;
  }

  for (const capsule of previousCapsules) {
    for (const kind of ['photo', 'audio'] as const) {
      const file = capsuleFile(capsule.id, capsule[kind], kind);
      if (file) deleteCapsuleFile(file);
    }
  }

  await cancelReminderNotificationsAsync(currentReminders);
  let reminderSyncFailed = false;
  try {
    await repairReminderSchedules(db, { forceRescheduleAll: true });
    await syncCapsuleNotifications(db);
  } catch (error) {
    reminderSyncFailed = true;
    console.warn('Backup restored, but reminder sync failed', error);
  }
  return { eventCount: payload.events.length, reminderCount, reminderSyncFailed };
}
