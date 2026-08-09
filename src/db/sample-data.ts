import type {
  EventRecord,
  ReminderRecord,
} from '../features/events/domain/types';
import { shiftDateOnly, todayDateOnly } from '../lib/dates/date-only';
import { DEFAULT_REMINDER_PRESETS } from '../lib/notifications/defaults';

type SampleSeedData = {
  events: EventRecord[];
  reminders: ReminderRecord[];
};

function nowIso() {
  return new Date().toISOString();
}

function withYear(dateOnly: string, year: number) {
  return `${year}${dateOnly.slice(4)}`;
}

function createReminderSeed(eventId: string, updatedAt: string): ReminderRecord[] {
  return DEFAULT_REMINDER_PRESETS.map((preset) => ({
    id: `sample-reminder-${eventId}-${preset.sortOrder}`,
    eventId,
    enabled: true,
    daysBefore: preset.daysBefore,
    timeLocal: preset.timeLocal,
    notificationId: null,
    sortOrder: preset.sortOrder,
    updatedAt,
  }));
}

export function createSampleSeedData(referenceDate: string = todayDateOnly()): SampleSeedData {
  const updatedAt = nowIso();
  const sampleEvents: EventRecord[] = [
    {
      id: 'sample-event-alex-birthday',
      type: 'birthday',
      title: 'Alex',
      relation: 'friend',
      profileImageUri: null,
      anchorDate: withYear(referenceDate, 1996),
      recurrence: 'yearly',
      counterStyle: 'auto',
      notes: 'Sample event for the Today bucket.',
      isArchived: false,
      createdAt: updatedAt,
      updatedAt,
    },
    {
      id: 'sample-event-parents-anniversary',
      type: 'anniversary',
      title: 'Parents',
      relation: 'family',
      profileImageUri: null,
      anchorDate: withYear(shiftDateOnly(referenceDate, 4), 1998),
      recurrence: 'yearly',
      counterStyle: 'auto',
      notes: 'Sample event landing in This Week.',
      isArchived: false,
      createdAt: updatedAt,
      updatedAt,
    },
    {
      id: 'sample-event-renew-passport',
      type: 'custom',
      title: 'Passport Renewal',
      relation: null,
      profileImageUri: null,
      anchorDate: withYear(shiftDateOnly(referenceDate, 12), 2023),
      recurrence: 'yearly',
      counterStyle: 'auto',
      notes: 'Sample custom date for the This Month bucket when possible.',
      isArchived: false,
      createdAt: updatedAt,
      updatedAt,
    },
    {
      id: 'sample-event-jamie-birthday',
      type: 'birthday',
      title: 'Jamie',
      relation: 'cousin',
      profileImageUri: null,
      anchorDate: withYear(shiftDateOnly(referenceDate, 47), 1989),
      recurrence: 'yearly',
      counterStyle: 'auto',
      notes: 'Sample future birthday in the Upcoming bucket.',
      isArchived: false,
      createdAt: updatedAt,
      updatedAt,
    },
    {
      id: 'sample-event-house-move',
      type: 'custom',
      title: 'House Move',
      relation: null,
      profileImageUri: null,
      anchorDate: withYear(shiftDateOnly(referenceDate, 91), 2021),
      recurrence: 'yearly',
      counterStyle: 'auto',
      notes: 'Another future sample event to make the list less sparse.',
      isArchived: false,
      createdAt: updatedAt,
      updatedAt,
    },
    {
      id: 'sample-event-sam-riley-anniversary',
      type: 'anniversary',
      title: 'Sam & Riley',
      relation: 'friends',
      profileImageUri: null,
      anchorDate: withYear(shiftDateOnly(referenceDate, 185), 2017),
      recurrence: 'yearly',
      counterStyle: 'auto',
      notes: 'Longer-range anniversary sample.',
      isArchived: false,
      createdAt: updatedAt,
      updatedAt,
    },
  ];

  const reminders: ReminderRecord[] = [
    ...createReminderSeed('sample-event-alex-birthday', updatedAt),
    ...createReminderSeed('sample-event-parents-anniversary', updatedAt),
    ...createReminderSeed('sample-event-jamie-birthday', updatedAt),
  ];

  return {
    events: sampleEvents,
    reminders,
  };
}
