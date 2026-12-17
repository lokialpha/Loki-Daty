export const CAPSULE_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS time_capsules (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  letter TEXT NOT NULL,
  unlock_at TEXT NOT NULL,
  notify INTEGER NOT NULL,
  photo TEXT,
  audio TEXT
);
`;
