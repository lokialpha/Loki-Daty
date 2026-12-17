import type { EventRecord, LeapDayPolicy, ReminderPreset } from '../../features/events/domain/types';
import { combineDateAndTime, formatDateOnly, shiftDateOnly } from '../dates/date-only';
import { getNextOccurrenceDate } from '../dates/event-metrics';

export function resolveReminderSchedule(
  event: Pick<EventRecord, 'anchorDate' | 'recurrence'>,
  reminder: Pick<ReminderPreset, 'daysBefore' | 'timeLocal'>,
  leapDayPolicy: LeapDayPolicy,
  referenceTime: Date
) {
  // Look ahead by the full lead time, even when it spans several monthly repeats.
  const firstPossible = shiftDateOnly(formatDateOnly(referenceTime), reminder.daysBefore);
  let occurrenceDate = getNextOccurrenceDate(event, firstPossible, leapDayPolicy);
  const triggerFor = (date: string) =>
    combineDateAndTime(shiftDateOnly(date, -reminder.daysBefore), reminder.timeLocal);
  let triggerDate = triggerFor(occurrenceDate);
  if (triggerDate <= referenceTime) {
    occurrenceDate = getNextOccurrenceDate(event, shiftDateOnly(occurrenceDate, 1), leapDayPolicy);
    triggerDate = triggerFor(occurrenceDate);
  }
  return { occurrenceDate, triggerDate };
}
