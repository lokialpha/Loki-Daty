import { formatDateOnly } from '../dates/date-only';

export function opensCelebrationCard(
  scheduledAt: string,
  nextOccurrenceDate: string,
  isArchived: boolean,
  now: Date = new Date()
): boolean {
  const scheduled = new Date(scheduledAt);
  if (isArchived || !Number.isFinite(scheduled.getTime())) return false;

  const today = formatDateOnly(now);
  return nextOccurrenceDate === today && formatDateOnly(scheduled) === today;
}
