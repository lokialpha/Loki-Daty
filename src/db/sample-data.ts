import type {
  EventRecord,
  ReminderRecord,
  ReminderPreset,
} from '../features/events/domain/types';
import { shiftDateOnly, todayDateOnly } from '../lib/dates/date-only';
import { DEFAULT_REMINDER_PRESETS } from '../lib/notifications/defaults';

export const SAMPLE_EVENT_IDS = [
  'sample-event-moms-birthday',
  'sample-event-team-meeting',
  'sample-event-pay-electricity-bill',
  'sample-event-dentist-appointment',
  'sample-event-drink-water-reminder',
  'sample-event-gym-session',
  'sample-event-project-deadline',
  'sample-event-car-insurance-renewal',
  'sample-event-friends-birthday',
  'sample-event-monthly-rent-payment',
] as const;

type SampleSeedData = {
  events: EventRecord[];
  reminders: ReminderRecord[];
};

type ReminderTypeLabel = 'one-time' | 'daily' | 'weekly' | 'monthly' | 'yearly';

function nowIso() {
  return new Date().toISOString();
}

function withYear(dateOnly: string, year: number) {
  return `${year}${dateOnly.slice(4)}`;
}

function withMonthDay(referenceDate: string, month: number, day: number) {
  const year = Number(referenceDate.slice(0, 4));
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function createReminderSeed(
  eventId: string,
  updatedAt: string,
  presets: ReminderPreset[],
  enabled = true
): ReminderRecord[] {
  return presets.map((preset) => ({
    id: `sample-reminder-${eventId}-${preset.sortOrder}`,
    eventId,
    enabled,
    daysBefore: preset.daysBefore,
    timeLocal: preset.timeLocal,
    notificationId: null,
    sortOrder: preset.sortOrder,
    updatedAt,
  }));
}

function qaNote(reminderType: ReminderTypeLabel, detail: string) {
  return `[QA ${reminderType}] ${detail}`;
}

export function createSampleSeedData(referenceDate: string = todayDateOnly()): SampleSeedData {
  const updatedAt = nowIso();
  const sampleEvents: EventRecord[] = [
    {
      id: 'sample-event-moms-birthday',
      type: 'birthday',
      title: "Mom's Birthday",
      relation: 'family',
      profileImageUri: null,
      anchorDate: withMonthDay(referenceDate, 3, 12),
      recurrence: 'yearly',
      notes: qaNote('yearly', 'Birthday reminder. Last occurrence passed earlier this year.'),
      isArchived: false,
      createdAt: updatedAt,
      updatedAt,
    },
    {
      id: 'sample-event-team-meeting',
      type: 'custom',
      title: 'Team Meeting',
      relation: 'work',
      profileImageUri: null,
      anchorDate: referenceDate,
      recurrence: 'yearly',
      notes: qaNote('one-time', 'Work meeting scheduled for today.'),
      isArchived: true,
      createdAt: updatedAt,
      updatedAt,
    },
    {
      id: 'sample-event-pay-electricity-bill',
      type: 'custom',
      title: 'Pay Electricity Bill',
      relation: null,
      profileImageUri: null,
      anchorDate: withMonthDay(referenceDate, 6, 5),
      recurrence: 'monthly',
      notes: qaNote('monthly', 'Bill payment due earlier this month.'),
      isArchived: true,
      createdAt: updatedAt,
      updatedAt,
    },
    {
      id: 'sample-event-dentist-appointment',
      type: 'custom',
      title: 'Dentist Appointment',
      relation: null,
      profileImageUri: null,
      anchorDate: shiftDateOnly(referenceDate, -7),
      recurrence: 'yearly',
      notes: qaNote('one-time', 'Health check-up that already passed this cycle.'),
      isArchived: true,
      createdAt: updatedAt,
      updatedAt,
    },
    {
      id: 'sample-event-drink-water-reminder',
      type: 'custom',
      title: 'Drink Water Reminder',
      relation: null,
      profileImageUri: null,
      anchorDate: referenceDate,
      recurrence: 'monthly',
      notes: qaNote('daily', 'Personal hydration reminder landing today.'),
      isArchived: false,
      createdAt: updatedAt,
      updatedAt,
    },
    {
      id: 'sample-event-gym-session',
      type: 'custom',
      title: 'Gym Session',
      relation: null,
      profileImageUri: null,
      anchorDate: shiftDateOnly(referenceDate, 1),
      recurrence: 'monthly',
      notes: qaNote('weekly', 'Personal fitness session due tomorrow.'),
      isArchived: false,
      createdAt: updatedAt,
      updatedAt,
    },
    {
      id: 'sample-event-project-deadline',
      type: 'custom',
      title: 'Project Deadline',
      relation: 'work',
      profileImageUri: null,
      anchorDate: shiftDateOnly(referenceDate, 5),
      recurrence: 'yearly',
      notes: qaNote('one-time', 'Work deliverable due next week.'),
      isArchived: false,
      createdAt: updatedAt,
      updatedAt,
    },
    {
      id: 'sample-event-car-insurance-renewal',
      type: 'custom',
      title: 'Car Insurance Renewal',
      relation: null,
      profileImageUri: null,
      anchorDate: shiftDateOnly(referenceDate, 18),
      recurrence: 'yearly',
      notes: qaNote('yearly', 'Annual policy renewal later next month.'),
      isArchived: false,
      createdAt: updatedAt,
      updatedAt,
    },
    {
      id: 'sample-event-friends-birthday',
      type: 'birthday',
      title: "Friend's Birthday",
      relation: 'friend',
      profileImageUri: null,
      anchorDate: withYear(withMonthDay(referenceDate, 7, 20), 1994),
      recurrence: 'yearly',
      notes: qaNote('yearly', 'Birthday reminder later next month.'),
      isArchived: false,
      createdAt: updatedAt,
      updatedAt,
    },
    {
      id: 'sample-event-monthly-rent-payment',
      type: 'custom',
      title: 'Monthly Rent Payment',
      relation: null,
      profileImageUri: null,
      anchorDate: withYear(withMonthDay(referenceDate, 7, 1), 2022),
      recurrence: 'monthly',
      notes: qaNote('monthly', 'Recurring rent payment due next month.'),
      isArchived: false,
      createdAt: updatedAt,
      updatedAt,
    },
  ];

  const reminders: ReminderRecord[] = [
    ...createReminderSeed('sample-event-moms-birthday', updatedAt, DEFAULT_REMINDER_PRESETS),
    ...createReminderSeed('sample-event-team-meeting', updatedAt, [
      { daysBefore: 0, timeLocal: '08:30', sortOrder: 0 },
    ]),
    ...createReminderSeed('sample-event-pay-electricity-bill', updatedAt, [
      { daysBefore: 2, timeLocal: '18:00', sortOrder: 0 },
    ]),
    ...createReminderSeed('sample-event-dentist-appointment', updatedAt, [
      { daysBefore: 1, timeLocal: '08:00', sortOrder: 0 },
    ]),
    ...createReminderSeed('sample-event-drink-water-reminder', updatedAt, [
      { daysBefore: 0, timeLocal: '08:00', sortOrder: 0 },
      { daysBefore: 0, timeLocal: '12:00', sortOrder: 1 },
      { daysBefore: 0, timeLocal: '18:00', sortOrder: 2 },
    ]),
    ...createReminderSeed('sample-event-gym-session', updatedAt, [
      { daysBefore: 0, timeLocal: '07:00', sortOrder: 0 },
    ]),
    ...createReminderSeed('sample-event-project-deadline', updatedAt, [
      { daysBefore: 7, timeLocal: '09:00', sortOrder: 0 },
      { daysBefore: 3, timeLocal: '09:00', sortOrder: 1 },
      { daysBefore: 1, timeLocal: '09:00', sortOrder: 2 },
    ]),
    ...createReminderSeed('sample-event-car-insurance-renewal', updatedAt, [
      { daysBefore: 30, timeLocal: '10:00', sortOrder: 0 },
      { daysBefore: 7, timeLocal: '10:00', sortOrder: 1 },
    ]),
    ...createReminderSeed('sample-event-friends-birthday', updatedAt, DEFAULT_REMINDER_PRESETS),
    ...createReminderSeed('sample-event-monthly-rent-payment', updatedAt, [
      { daysBefore: 5, timeLocal: '09:00', sortOrder: 0 },
      { daysBefore: 1, timeLocal: '09:00', sortOrder: 1 },
    ]),
  ];

  return {
    events: sampleEvents,
    reminders,
  };
}
