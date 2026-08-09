import Constants from 'expo-constants';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { SettingsRecord } from '../features/events/domain/types';
import { DEFAULT_LEAP_DAY_POLICY } from '../lib/dates/constants';
import {
  DEFAULT_REMINDER_PRESETS,
  DEFAULT_REMINDERS_ENABLED,
} from '../lib/notifications/defaults';
import { serializeReminderPresets } from '../lib/notifications/presets';
import { createSampleSeedData } from './sample-data';
import { DATABASE_VERSION } from './client';
import { INITIAL_SCHEMA_SQL } from './migrations/001_init';

export const SETTINGS_ROW_ID = 'app_settings';

export const DEFAULT_SETTINGS: SettingsRecord = {
  id: SETTINGS_ROW_ID,
  defaultReminderTime: DEFAULT_REMINDER_PRESETS[0]?.timeLocal ?? '09:00',
  defaultRemindersEnabled: DEFAULT_REMINDERS_ENABLED,
  defaultReminderPresets: DEFAULT_REMINDER_PRESETS.map((preset) => ({
    daysBefore: preset.daysBefore,
    timeLocal: preset.timeLocal,
    sortOrder: preset.sortOrder,
  })),
  leapDayPolicy: DEFAULT_LEAP_DAY_POLICY,
  notificationPermissionStatus: 'undetermined',
  appearancePreference: 'system',
};

type TableInfoRow = {
  name: string;
};

type AppConfigExtra = {
  seedSampleData?: boolean;
};

function shouldSeedSampleEvents() {
  const extra = (Constants.expoConfig?.extra ?? {}) as AppConfigExtra;
  return __DEV__ && extra.seedSampleData === true;
}

async function ensureSettingsColumns(db: SQLiteDatabase) {
  const columns = await db.getAllAsync<TableInfoRow>('PRAGMA table_info(settings)');
  const columnNames = new Set(columns.map((column) => column.name));

  if (!columnNames.has('default_reminders_enabled')) {
    await db.execAsync(
      'ALTER TABLE settings ADD COLUMN default_reminders_enabled INTEGER NOT NULL DEFAULT 0;'
    );
  }

  if (!columnNames.has('default_reminder_presets_json')) {
    const serializedDefaults = serializeReminderPresets(DEFAULT_SETTINGS.defaultReminderPresets);
    await db.execAsync(
      `ALTER TABLE settings ADD COLUMN default_reminder_presets_json TEXT NOT NULL DEFAULT '${serializedDefaults}';`
    );
  }

  if (!columnNames.has('appearance_preference')) {
    await db.execAsync(
      `ALTER TABLE settings ADD COLUMN appearance_preference TEXT NOT NULL DEFAULT '${DEFAULT_SETTINGS.appearancePreference}';`
    );
  }
}

async function ensureEventColumns(db: SQLiteDatabase) {
  const columns = await db.getAllAsync<TableInfoRow>('PRAGMA table_info(events)');
  const columnNames = new Set(columns.map((column) => column.name));

  if (!columnNames.has('relation')) {
    await db.execAsync('ALTER TABLE events ADD COLUMN relation TEXT;');
  }

  if (!columnNames.has('profile_image_uri')) {
    await db.execAsync('ALTER TABLE events ADD COLUMN profile_image_uri TEXT;');
  }

  if (!columnNames.has('counter_style')) {
    await db.execAsync(
      "ALTER TABLE events ADD COLUMN counter_style TEXT NOT NULL DEFAULT 'auto';"
    );
  }
}

type CountRow = {
  count: number;
};

async function seedSampleEventsIfEmpty(db: SQLiteDatabase) {
  // Keep demo data opt-in so real users can reach a true empty state.
  if (!shouldSeedSampleEvents()) {
    return;
  }

  const row = await db.getFirstAsync<CountRow>('SELECT COUNT(*) AS count FROM events');
  if ((row?.count ?? 0) > 0) {
    return;
  }

  const seedData = createSampleSeedData();

  await db.withTransactionAsync(async () => {
    for (const event of seedData.events) {
      await db.runAsync(
        `INSERT OR IGNORE INTO events (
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
          event.counterStyle,
          event.notes,
          Number(event.isArchived),
          event.createdAt,
          event.updatedAt,
        ]
      );
    }

    for (const reminder of seedData.reminders) {
      await db.runAsync(
        `INSERT OR IGNORE INTO reminders (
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
  });
}

export async function initializeDatabase(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await db.execAsync(INITIAL_SCHEMA_SQL);
  await ensureEventColumns(db);
  await ensureSettingsColumns(db);
  await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION};`);
  await db.runAsync(
    `INSERT OR IGNORE INTO settings (
      id,
      default_reminder_time,
      default_reminders_enabled,
      default_reminder_presets_json,
      leap_day_policy,
      notification_permission_status,
      appearance_preference
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      DEFAULT_SETTINGS.id,
      DEFAULT_SETTINGS.defaultReminderTime,
      Number(DEFAULT_SETTINGS.defaultRemindersEnabled),
      serializeReminderPresets(DEFAULT_SETTINGS.defaultReminderPresets),
      DEFAULT_SETTINGS.leapDayPolicy,
      DEFAULT_SETTINGS.notificationPermissionStatus,
      DEFAULT_SETTINGS.appearancePreference,
    ]
  );
  await db.runAsync(
    `UPDATE settings
     SET default_reminder_time = COALESCE(default_reminder_time, ?),
         default_reminders_enabled = COALESCE(default_reminders_enabled, ?),
         default_reminder_presets_json = COALESCE(default_reminder_presets_json, ?),
         leap_day_policy = COALESCE(leap_day_policy, ?),
         notification_permission_status = COALESCE(notification_permission_status, ?),
         appearance_preference = COALESCE(appearance_preference, ?)
     WHERE id = ?`,
    [
      DEFAULT_SETTINGS.defaultReminderTime,
      Number(DEFAULT_SETTINGS.defaultRemindersEnabled),
      serializeReminderPresets(DEFAULT_SETTINGS.defaultReminderPresets),
      DEFAULT_SETTINGS.leapDayPolicy,
      DEFAULT_SETTINGS.notificationPermissionStatus,
      DEFAULT_SETTINGS.appearancePreference,
      DEFAULT_SETTINGS.id,
    ]
  );
  await seedSampleEventsIfEmpty(db);
}
