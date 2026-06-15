import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(__dirname, '..');
const databasePath = join(projectRoot, '.seed', 'loki-daty.db');

function readSchemaSql() {
  const migrationPath = join(projectRoot, 'src/db/migrations/001_init.ts');
  const source = readFileSync(migrationPath, 'utf8');
  const match = /export const INITIAL_SCHEMA_SQL = `([\s\S]*?)`;/m.exec(source);

  if (!match) {
    throw new Error('Could not read INITIAL_SCHEMA_SQL from migrations/001_init.ts');
  }

  return match[1];
}

function formatDateOnly(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function shiftDateOnly(value, amount) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + amount);
  return formatDateOnly(date);
}

function withYear(dateOnly, year) {
  return `${year}${dateOnly.slice(4)}`;
}

function withMonthDay(referenceDate, month, day) {
  const year = Number(referenceDate.slice(0, 4));
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function qaNote(reminderType, detail) {
  return `[QA ${reminderType}] ${detail}`;
}

function createSampleSeedData(referenceDate = formatDateOnly(new Date())) {
  const updatedAt = new Date().toISOString();

  const events = [
    {
      id: 'sample-event-moms-birthday',
      type: 'birthday',
      title: "Mom's Birthday",
      relation: 'family',
      anchorDate: withMonthDay(referenceDate, 3, 12),
      recurrence: 'yearly',
      notes: qaNote('yearly', 'Birthday reminder. Last occurrence passed earlier this year.'),
      isArchived: 0,
    },
    {
      id: 'sample-event-team-meeting',
      type: 'custom',
      title: 'Team Meeting',
      relation: 'work',
      anchorDate: referenceDate,
      recurrence: 'yearly',
      notes: qaNote('one-time', 'Work meeting scheduled for today.'),
      isArchived: 1,
    },
    {
      id: 'sample-event-pay-electricity-bill',
      type: 'custom',
      title: 'Pay Electricity Bill',
      relation: null,
      anchorDate: withMonthDay(referenceDate, 6, 5),
      recurrence: 'monthly',
      notes: qaNote('monthly', 'Bill payment due earlier this month.'),
      isArchived: 1,
    },
    {
      id: 'sample-event-dentist-appointment',
      type: 'custom',
      title: 'Dentist Appointment',
      relation: null,
      anchorDate: shiftDateOnly(referenceDate, -7),
      recurrence: 'yearly',
      notes: qaNote('one-time', 'Health check-up that already passed this cycle.'),
      isArchived: 1,
    },
    {
      id: 'sample-event-drink-water-reminder',
      type: 'custom',
      title: 'Drink Water Reminder',
      relation: null,
      anchorDate: referenceDate,
      recurrence: 'monthly',
      notes: qaNote('daily', 'Personal hydration reminder landing today.'),
      isArchived: 0,
    },
    {
      id: 'sample-event-gym-session',
      type: 'custom',
      title: 'Gym Session',
      relation: null,
      anchorDate: shiftDateOnly(referenceDate, 1),
      recurrence: 'monthly',
      notes: qaNote('weekly', 'Personal fitness session due tomorrow.'),
      isArchived: 0,
    },
    {
      id: 'sample-event-project-deadline',
      type: 'custom',
      title: 'Project Deadline',
      relation: 'work',
      anchorDate: shiftDateOnly(referenceDate, 5),
      recurrence: 'yearly',
      notes: qaNote('one-time', 'Work deliverable due next week.'),
      isArchived: 0,
    },
    {
      id: 'sample-event-car-insurance-renewal',
      type: 'custom',
      title: 'Car Insurance Renewal',
      relation: null,
      anchorDate: shiftDateOnly(referenceDate, 18),
      recurrence: 'yearly',
      notes: qaNote('yearly', 'Annual policy renewal later next month.'),
      isArchived: 0,
    },
    {
      id: 'sample-event-friends-birthday',
      type: 'birthday',
      title: "Friend's Birthday",
      relation: 'friend',
      anchorDate: withYear(withMonthDay(referenceDate, 7, 20), 1994),
      recurrence: 'yearly',
      notes: qaNote('yearly', 'Birthday reminder later next month.'),
      isArchived: 0,
    },
    {
      id: 'sample-event-monthly-rent-payment',
      type: 'custom',
      title: 'Monthly Rent Payment',
      relation: null,
      anchorDate: withYear(withMonthDay(referenceDate, 7, 1), 2022),
      recurrence: 'monthly',
      notes: qaNote('monthly', 'Recurring rent payment due next month.'),
      isArchived: 0,
    },
  ];

  const reminderPresets = {
    'sample-event-moms-birthday': [
      { daysBefore: 3, timeLocal: '09:00', sortOrder: 0 },
      { daysBefore: 1, timeLocal: '22:00', sortOrder: 1 },
    ],
    'sample-event-team-meeting': [{ daysBefore: 0, timeLocal: '08:30', sortOrder: 0 }],
    'sample-event-pay-electricity-bill': [{ daysBefore: 2, timeLocal: '18:00', sortOrder: 0 }],
    'sample-event-dentist-appointment': [{ daysBefore: 1, timeLocal: '08:00', sortOrder: 0 }],
    'sample-event-drink-water-reminder': [
      { daysBefore: 0, timeLocal: '08:00', sortOrder: 0 },
      { daysBefore: 0, timeLocal: '12:00', sortOrder: 1 },
      { daysBefore: 0, timeLocal: '18:00', sortOrder: 2 },
    ],
    'sample-event-gym-session': [{ daysBefore: 0, timeLocal: '07:00', sortOrder: 0 }],
    'sample-event-project-deadline': [
      { daysBefore: 7, timeLocal: '09:00', sortOrder: 0 },
      { daysBefore: 3, timeLocal: '09:00', sortOrder: 1 },
      { daysBefore: 1, timeLocal: '09:00', sortOrder: 2 },
    ],
    'sample-event-car-insurance-renewal': [
      { daysBefore: 30, timeLocal: '10:00', sortOrder: 0 },
      { daysBefore: 7, timeLocal: '10:00', sortOrder: 1 },
    ],
    'sample-event-friends-birthday': [
      { daysBefore: 3, timeLocal: '09:00', sortOrder: 0 },
      { daysBefore: 1, timeLocal: '22:00', sortOrder: 1 },
    ],
    'sample-event-monthly-rent-payment': [
      { daysBefore: 5, timeLocal: '09:00', sortOrder: 0 },
      { daysBefore: 1, timeLocal: '09:00', sortOrder: 1 },
    ],
  };

  const reminders = events.flatMap((event) =>
    reminderPresets[event.id].map((preset) => ({
      id: `sample-reminder-${event.id}-${preset.sortOrder}`,
      eventId: event.id,
      enabled: 1,
      daysBefore: preset.daysBefore,
      timeLocal: preset.timeLocal,
      notificationId: null,
      sortOrder: preset.sortOrder,
      updatedAt,
    }))
  );

  return { events, reminders, updatedAt };
}

function seedDatabase(db) {
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(readSchemaSql());

  const seedData = createSampleSeedData();

  const insertEvent = db.prepare(
    `INSERT OR REPLACE INTO events (
      id,
      type,
      title,
      relation,
      profile_image_uri,
      anchor_date,
      recurrence,
      notes,
      is_archived,
      created_at,
      updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const insertReminder = db.prepare(
    `INSERT INTO reminders (
      id,
      event_id,
      enabled,
      days_before,
      time_local,
      notification_id,
      sort_order,
      updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );

  db.exec('BEGIN');
  try {
    db.exec("DELETE FROM events WHERE id LIKE 'sample-event-%'");

    for (const event of seedData.events) {
      insertEvent.run(
        event.id,
        event.type,
        event.title,
        event.relation,
        null,
        event.anchorDate,
        event.recurrence,
        event.notes,
        event.isArchived,
        seedData.updatedAt,
        seedData.updatedAt
      );
    }

    for (const reminder of seedData.reminders) {
      insertReminder.run(
        reminder.id,
        reminder.eventId,
        reminder.enabled,
        reminder.daysBefore,
        reminder.timeLocal,
        reminder.notificationId,
        reminder.sortOrder,
        reminder.updatedAt
      );
    }

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function printVerification(db) {
  const eventCount = db.prepare('SELECT COUNT(*) AS count FROM events').get();
  const reminderCount = db.prepare('SELECT COUNT(*) AS count FROM reminders').get();
  const rows = db
    .prepare(
      `SELECT title, anchor_date, recurrence, CASE WHEN is_archived = 1 THEN 'Completed' ELSE 'Active' END AS status
       FROM events
       WHERE id LIKE 'sample-event-%'
       ORDER BY title COLLATE NOCASE ASC`
    )
    .all();

  console.log(`Inserted ${eventCount.count} events and ${reminderCount.count} reminders into ${databasePath}`);
  console.log('');
  console.log('Title | Date | Reminder Type | Status');
  console.log('--- | --- | --- | ---');

  for (const row of rows) {
    console.log(`${row.title} | ${row.anchor_date} | ${row.recurrence} | ${row.status}`);
  }
}

mkdirSync(dirname(databasePath), { recursive: true });
const db = new DatabaseSync(databasePath);
seedDatabase(db);
printVerification(db);
db.close();
