import type { SQLiteDatabase } from 'expo-sqlite';

import { createSQLiteRepositories } from '../../../db/repositories/sqlite';
import { createId } from '../../../lib/ids';
import type { NotificationHistoryRecord } from '../domain/types';

const notificationHistoryListeners = new Set<() => void>();

function emitNotificationHistoryChanged() {
  for (const listener of notificationHistoryListeners) {
    listener();
  }
}

type RuntimeNotificationRecordInput = {
  eventId: string;
  notificationId: string;
  title: string;
  message: string;
  scheduledAt: string;
  triggeredAt: string;
  isRead: boolean;
};

function nowIso() {
  return new Date().toISOString();
}

async function upsertRuntimeNotificationRecord(
  db: SQLiteDatabase,
  input: RuntimeNotificationRecordInput
) {
  const repositories = createSQLiteRepositories(db);
  const existing = await repositories.notificationHistory.getByNotificationId(
    input.notificationId
  );
  const timestamp = nowIso();

  const record: NotificationHistoryRecord = existing
    ? {
        ...existing,
        eventId: input.eventId,
        title: input.title,
        message: input.message,
        scheduledAt: input.scheduledAt,
        triggeredAt: existing.triggeredAt ?? input.triggeredAt,
        isRead: input.isRead || existing.isRead,
        updatedAt: timestamp,
      }
    : {
        id: createId('notification_history'),
        eventId: input.eventId,
        notificationId: input.notificationId,
        title: input.title,
        message: input.message,
        scheduledAt: input.scheduledAt,
        triggeredAt: input.triggeredAt,
        isRead: input.isRead,
        createdAt: timestamp,
        updatedAt: timestamp,
      };

  await repositories.notificationHistory.upsert(record);
  emitNotificationHistoryChanged();
  return record;
}

export async function listNotificationHistory(db: SQLiteDatabase) {
  const repositories = createSQLiteRepositories(db);
  return repositories.notificationHistory.listDelivered();
}

export async function getUnreadNotificationCount(db: SQLiteDatabase) {
  const repositories = createSQLiteRepositories(db);
  return repositories.notificationHistory.countUnread();
}

export function subscribeNotificationHistory(listener: () => void) {
  notificationHistoryListeners.add(listener);

  return () => {
    notificationHistoryListeners.delete(listener);
  };
}

export async function setNotificationHistoryReadState(
  db: SQLiteDatabase,
  notificationHistoryId: string,
  isRead: boolean
) {
  const repositories = createSQLiteRepositories(db);
  await repositories.notificationHistory.setReadState(notificationHistoryId, isRead);
  emitNotificationHistoryChanged();
}

export async function removeNotificationHistory(
  db: SQLiteDatabase,
  notificationHistoryId: string
) {
  const repositories = createSQLiteRepositories(db);
  await repositories.notificationHistory.remove(notificationHistoryId);
  emitNotificationHistoryChanged();
}

export async function recordDeliveredNotification(
  db: SQLiteDatabase,
  input: Omit<RuntimeNotificationRecordInput, 'isRead'>
) {
  return upsertRuntimeNotificationRecord(db, {
    ...input,
    isRead: false,
  });
}

export async function recordOpenedNotification(
  db: SQLiteDatabase,
  input: Omit<RuntimeNotificationRecordInput, 'isRead'>
) {
  return upsertRuntimeNotificationRecord(db, {
    ...input,
    isRead: true,
  });
}
