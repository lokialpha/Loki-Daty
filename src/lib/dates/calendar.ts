import type { EventListItem, LeapDayPolicy } from '../../features/events/domain/types';
import { formatDateOnly } from './date-only';
import { getNextOccurrenceDate } from './event-metrics';

export function monthAgenda(
  items: EventListItem[],
  month: Date,
  policy: LeapDayPolicy
) {
  const start = formatDateOnly(new Date(month.getFullYear(), month.getMonth(), 1, 12));
  const result = new Map<string, EventListItem[]>();
  for (const item of items) {
    if (item.isArchived) continue;
    const day = getNextOccurrenceDate(item, start, policy);
    if (day.slice(0, 7) !== start.slice(0, 7)) continue;
    const list = result.get(day) ?? [];
    list.push(item);
    result.set(day, list);
  }
  return result;
}
