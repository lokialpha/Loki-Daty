export const INITIAL_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY NOT NULL,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  relation TEXT,
  profile_image_uri TEXT,
  anchor_date TEXT NOT NULL,
  recurrence TEXT NOT NULL DEFAULT 'yearly',
  counter_style TEXT NOT NULL DEFAULT 'auto',
  notes TEXT,
  is_archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reminders (
  id TEXT PRIMARY KEY NOT NULL,
  event_id TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0,
  days_before INTEGER NOT NULL DEFAULT 0,
  time_local TEXT NOT NULL,
  notification_id TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS notification_history (
  id TEXT PRIMARY KEY NOT NULL,
  event_id TEXT NOT NULL,
  notification_id TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  scheduled_at TEXT NOT NULL,
  triggered_at TEXT,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS settings (
  id TEXT PRIMARY KEY NOT NULL,
  default_reminder_time TEXT NOT NULL,
  default_reminders_enabled INTEGER NOT NULL DEFAULT 0,
  default_reminder_presets_json TEXT NOT NULL DEFAULT '[]',
  leap_day_policy TEXT NOT NULL,
  notification_permission_status TEXT NOT NULL,
  appearance_preference TEXT NOT NULL DEFAULT 'system'
);

CREATE INDEX IF NOT EXISTS notification_history_event_id_idx
  ON notification_history(event_id);

CREATE INDEX IF NOT EXISTS notification_history_visibility_idx
  ON notification_history(triggered_at DESC, is_read ASC, scheduled_at DESC);
`;
