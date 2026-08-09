import type { SQLiteDatabase } from 'expo-sqlite';

import type {
  EventRecord,
  ReminderRecord,
  SettingsRecord,
} from '../../features/events/domain/types';
import type { NotificationHistoryRecord } from '../../features/notifications/domain/types';
import { DEFAULT_COUNTER_STYLE } from '../../lib/dates/constants';
import { normalizeCounterStyle } from '../../lib/dates/event-metrics';
import {
  parseReminderPresets,
  serializeReminderPresets,
} from '../../lib/notifications/presets';
import { SETTINGS_ROW_ID } from '../bootstrap';
import type {
  EventsRepository,
  NotificationHistoryRepository,
  RemindersRepository,
  SettingsRepository,
} from './contracts';

type EventRow = {
  id: string;
  type: EventRecord['type'];
  title: string;
  relation: string | null;
  profile_image_uri: string | null;
  anchor_date: string;
  recurrence: EventRecord['recurrence'];
  counter_style: string | null;
  notes: string | null;
  is_archived: number;
  created_at: string;
  updated_at: string;
};

type ReminderRow = {
  id: string;
  event_id: string;
  enabled: number;
  days_before: number;
  time_local: string;
  notification_id: string | null;
  sort_order: number;
  updated_at: string;
};

type SettingsRow = {
  id: string;
  default_reminder_time: string;
  default_reminders_enabled: number;
  default_reminder_presets_json: string;
  leap_day_policy: SettingsRecord['leapDayPolicy'];
  notification_permission_status: SettingsRecord['notificationPermissionStatus'];
  appearance_preference: SettingsRecord['appearancePreference'];
};

type NotificationHistoryRow = {
  id: string;
  event_id: string;
  notification_id: string;
  title: string;
  message: string;
  scheduled_at: string;
  triggered_at: string | null;
  is_read: number;
  created_at: string;
  updated_at: string;
};

type CountRow = {
  count: number;
};

function mapEventRow(row: EventRow): EventRecord {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    relation: row.relation,
    profileImageUri: row.profile_image_uri,
    anchorDate: row.anchor_date,
    recurrence: row.recurrence,
    counterStyle: normalizeCounterStyle(row.counter_style ?? DEFAULT_COUNTER_STYLE),
    notes: row.notes,
    isArchived: row.is_archived === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapReminderRow(row: ReminderRow): ReminderRecord {
  return {
    id: row.id,
    eventId: row.event_id,
    enabled: row.enabled === 1,
    daysBefore: row.days_before,
    timeLocal: row.time_local,
    notificationId: row.notification_id,
    sortOrder: row.sort_order,
    updatedAt: row.updated_at,
  };
}

function mapSettingsRow(row: SettingsRow): SettingsRecord {
  return {
    id: row.id,
    defaultReminderTime: row.default_reminder_time,
    defaultRemindersEnabled: row.default_reminders_enabled === 1,
    defaultReminderPresets: parseReminderPresets(row.default_reminder_presets_json),
    leapDayPolicy: row.leap_day_policy,
    notificationPermissionStatus: row.notification_permission_status,
    appearancePreference: row.appearance_preference,
  };
}

function mapNotificationHistoryRow(row: NotificationHistoryRow): NotificationHistoryRecord {
  return {
    id: row.id,
    eventId: row.event_id,
    notificationId: row.notification_id,
    title: row.title,
    message: row.message,
    scheduledAt: row.scheduled_at,
    triggeredAt: row.triggered_at,
    isRead: row.is_read === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createSQLiteRepositories(db: SQLiteDatabase): {
  events: EventsRepository;
  notificationHistory: NotificationHistoryRepository;
  reminders: RemindersRepository;
  settings: SettingsRepository;
} {
  return {
    events: {
      async list() {
        const rows = await db.getAllAsync<EventRow>(
          `SELECT * FROM events
           WHERE is_archived = 0
           ORDER BY title COLLATE NOCASE ASC`
        );
        return rows.map(mapEventRow);
      },
      async listArchived() {
        const rows = await db.getAllAsync<EventRow>(
          `SELECT * FROM events
           WHERE is_archived = 1
           ORDER BY title COLLATE NOCASE ASC`
        );
        return rows.map(mapEventRow);
      },
      async listAll() {
        const rows = await db.getAllAsync<EventRow>(
          `SELECT * FROM events
           ORDER BY is_archived ASC, title COLLATE NOCASE ASC`
        );
        return rows.map(mapEventRow);
      },
      async getById(id) {
        const row = await db.getFirstAsync<EventRow>('SELECT * FROM events WHERE id = ?', [id]);
        return row ? mapEventRow(row) : null;
      },
      async create(event) {
        await db.runAsync(
          `INSERT INTO events (
            id,
            type,
            title,
            relation,
            profile_image_uri,
            anchor_date,
            recurrence,
            counter_style,
            notes,
            is_archived,
            created_at,
            updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            event.id,
            event.type,
            event.title,
            event.relation,
            event.profileImageUri,
            event.anchorDate,
            event.recurrence,
            normalizeCounterStyle(event.counterStyle),
            event.notes,
            Number(event.isArchived),
            event.createdAt,
            event.updatedAt,
          ]
        );
      },
      async update(event) {
        await db.runAsync(
          `UPDATE events
           SET type = ?, title = ?, relation = ?, profile_image_uri = ?, anchor_date = ?, recurrence = ?, counter_style = ?, notes = ?, is_archived = ?, updated_at = ?
           WHERE id = ?`,
          [
            event.type,
            event.title,
            event.relation,
            event.profileImageUri,
            event.anchorDate,
            event.recurrence,
            normalizeCounterStyle(event.counterStyle),
            event.notes,
            Number(event.isArchived),
            event.updatedAt,
            event.id,
          ]
        );
      },
      async remove(id) {
        await db.runAsync('DELETE FROM events WHERE id = ?', [id]);
      },
    },
    notificationHistory: {
      async listDelivered() {
        const rows = await db.getAllAsync<NotificationHistoryRow>(
          `SELECT * FROM notification_history
           WHERE triggered_at IS NOT NULL
           ORDER BY is_read ASC, triggered_at DESC, scheduled_at DESC`
        );
        return rows.map(mapNotificationHistoryRow);
      },
      async countUnread() {
        const row = await db.getFirstAsync<CountRow>(
          `SELECT COUNT(*) AS count
           FROM notification_history
           WHERE triggered_at IS NOT NULL
             AND is_read = 0`
        );
        return row?.count ?? 0;
      },
      async getByNotificationId(notificationId) {
        const row = await db.getFirstAsync<NotificationHistoryRow>(
          `SELECT * FROM notification_history
           WHERE notification_id = ?`,
          [notificationId]
        );
        return row ? mapNotificationHistoryRow(row) : null;
      },
      async upsert(record) {
        await db.runAsync(
          `INSERT INTO notification_history (
            id,
            event_id,
            notification_id,
            title,
            message,
            scheduled_at,
            triggered_at,
            is_read,
            created_at,
            updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(notification_id) DO UPDATE SET
            event_id = excluded.event_id,
            title = excluded.title,
            message = excluded.message,
            scheduled_at = excluded.scheduled_at,
            triggered_at = excluded.triggered_at,
            is_read = excluded.is_read,
            updated_at = excluded.updated_at`,
          [
            record.id,
            record.eventId,
            record.notificationId,
            record.title,
            record.message,
            record.scheduledAt,
            record.triggeredAt,
            Number(record.isRead),
            record.createdAt,
            record.updatedAt,
          ]
        );
      },
      async replacePendingForEvent(eventId, records) {
        const timestamp = new Date().toISOString();

        await db.runAsync(
          `UPDATE notification_history
           SET triggered_at = scheduled_at,
               updated_at = ?
           WHERE event_id = ?
             AND triggered_at IS NULL
             AND scheduled_at <= ?`,
          [timestamp, eventId, timestamp]
        );

        await db.runAsync(
          `DELETE FROM notification_history
           WHERE event_id = ?
             AND triggered_at IS NULL`,
          [eventId]
        );

        for (const record of records) {
          await db.runAsync(
            `INSERT INTO notification_history (
              id,
              event_id,
              notification_id,
              title,
              message,
              scheduled_at,
              triggered_at,
              is_read,
              created_at,
              updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(notification_id) DO UPDATE SET
              event_id = excluded.event_id,
              title = excluded.title,
              message = excluded.message,
              scheduled_at = excluded.scheduled_at,
              triggered_at = excluded.triggered_at,
              is_read = excluded.is_read,
              updated_at = excluded.updated_at`,
            [
              record.id,
              record.eventId,
              record.notificationId,
              record.title,
              record.message,
              record.scheduledAt,
              record.triggeredAt,
              Number(record.isRead),
              record.createdAt,
              record.updatedAt,
            ]
          );
        }
      },
      async remove(id) {
        await db.runAsync('DELETE FROM notification_history WHERE id = ?', [id]);
      },
      async setReadState(id, isRead) {
        await db.runAsync(
          `UPDATE notification_history
           SET is_read = ?,
               updated_at = ?
           WHERE id = ?`,
          [Number(isRead), new Date().toISOString(), id]
        );
      },
      async removeByEventId(eventId) {
        await db.runAsync('DELETE FROM notification_history WHERE event_id = ?', [eventId]);
      },
      async removeAll() {
        await db.runAsync('DELETE FROM notification_history');
      },
    },
    reminders: {
      async list() {
        const rows = await db.getAllAsync<ReminderRow>(
          `SELECT * FROM reminders
           ORDER BY event_id ASC, sort_order ASC`
        );
        return rows.map(mapReminderRow);
      },
      async listByEventId(eventId) {
        const rows = await db.getAllAsync<ReminderRow>(
          `SELECT * FROM reminders
           WHERE event_id = ?
           ORDER BY sort_order ASC`,
          [eventId]
        );
        return rows.map(mapReminderRow);
      },
      async replaceForEvent(eventId, reminders) {
        await db.runAsync('DELETE FROM reminders WHERE event_id = ?', [eventId]);
        for (const reminder of reminders) {
          await db.runAsync(
            `INSERT INTO reminders (
              id,
              event_id,
              enabled,
              days_before,
              time_local,
              notification_id,
              sort_order,
              updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              reminder.id,
              reminder.eventId,
              Number(reminder.enabled),
              reminder.daysBefore,
              reminder.timeLocal,
              reminder.notificationId,
              reminder.sortOrder,
              reminder.updatedAt,
            ]
          );
        }
      },
      async removeByEventId(eventId) {
        await db.runAsync('DELETE FROM reminders WHERE event_id = ?', [eventId]);
      },
    },
    settings: {
      async get() {
        const row = await db.getFirstAsync<SettingsRow>(
          'SELECT * FROM settings WHERE id = ?',
          [SETTINGS_ROW_ID]
        );
        return row ? mapSettingsRow(row) : null;
      },
      async save(settings) {
        await db.runAsync(
          `INSERT INTO settings (
            id,
            default_reminder_time,
            default_reminders_enabled,
            default_reminder_presets_json,
            leap_day_policy,
            notification_permission_status,
            appearance_preference
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            default_reminder_time = excluded.default_reminder_time,
            default_reminders_enabled = excluded.default_reminders_enabled,
            default_reminder_presets_json = excluded.default_reminder_presets_json,
            leap_day_policy = excluded.leap_day_policy,
            notification_permission_status = excluded.notification_permission_status,
            appearance_preference = excluded.appearance_preference`,
          [
            settings.id,
            settings.defaultReminderTime,
            Number(settings.defaultRemindersEnabled),
            serializeReminderPresets(settings.defaultReminderPresets),
            settings.leapDayPolicy,
            settings.notificationPermissionStatus,
            settings.appearancePreference,
          ]
        );
      },
    },
  };
}
