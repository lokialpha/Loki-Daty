import { differenceInHours, intervalToDuration } from 'date-fns';

import type {
  EventComputedValues,
  EventRecord,
  HomeBucket,
  LeapDayPolicy,
} from '../../features/events/domain/types';
import { DEFAULT_LEAP_DAY_POLICY } from './constants';
import {
  compareDateOnly,
  differenceInDays,
  formatDateOnly,
  parseDateOnly,
} from './date-only';

function isLeapYear(year: number) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function resolveOccurrenceDate(anchorDate: string, year: number, leapDayPolicy: LeapDayPolicy) {
  const anchor = parseDateOnly(anchorDate);
  if (!anchor) {
    throw new Error(`Invalid anchor date: ${anchorDate}`);
  }

  if (anchor.month === 2 && anchor.day === 29 && !isLeapYear(year)) {
    const fallbackMonth = leapDayPolicy === 'feb_28' ? 2 : 3;
    const fallbackDay = leapDayPolicy === 'feb_28' ? 28 : 1;
    return formatDateOnly(new Date(year, fallbackMonth - 1, fallbackDay, 12, 0, 0, 0));
  }

  return formatDateOnly(new Date(year, anchor.month - 1, anchor.day, 12, 0, 0, 0));
}

function resolveMonthlyOccurrenceDate(anchorDate: string, year: number, month: number) {
  const anchor = parseDateOnly(anchorDate);
  if (!anchor) {
    throw new Error(`Invalid anchor date: ${anchorDate}`);
  }

  const lastDayOfMonth = new Date(year, month, 0, 12, 0, 0, 0).getDate();
  return formatDateOnly(
    new Date(year, month - 1, Math.min(anchor.day, lastDayOfMonth), 12, 0, 0, 0)
  );
}

function getHomeBucket(nextOccurrenceDate: string, today: string): HomeBucket {
  const daysUntil = differenceInDays(nextOccurrenceDate, today);
  const nextParts = parseDateOnly(nextOccurrenceDate);
  const todayParts = parseDateOnly(today);

  if (!nextParts || !todayParts) {
    throw new Error('Invalid date when resolving home bucket');
  }

  if (daysUntil === 0) {
    return 'today';
  }

  if (daysUntil <= 7) {
    return 'this_week';
  }

  if (nextParts.year === todayParts.year && nextParts.month === todayParts.month) {
    return 'this_month';
  }

  return 'upcoming';
}

export type DurationBreakdown = {
  years: number;
  months: number;
  days: number;
  hours: number;
  isFuture: boolean;
};

export type DurationCountMode = 'yearly' | 'monthly' | 'daily';

function getAnchorMoment(anchorDate: string) {
  const anchor = parseDateOnly(anchorDate);
  if (!anchor) {
    throw new Error(`Invalid date when resolving duration breakdown: ${anchorDate}`);
  }

  return new Date(anchor.year, anchor.month - 1, anchor.day, 0, 0, 0, 0);
}

export function getDurationBreakdownFromAnchor(
  anchorDate: string,
  referenceDate: Date = new Date()
): DurationBreakdown {
  const anchorMoment = getAnchorMoment(anchorDate);
  const isFuture = anchorMoment.getTime() > referenceDate.getTime();
  const duration = intervalToDuration({
    start: isFuture ? referenceDate : anchorMoment,
    end: isFuture ? anchorMoment : referenceDate,
  });

  return {
    years: duration.years ?? 0,
    months: duration.months ?? 0,
    days: duration.days ?? 0,
    hours: duration.hours ?? 0,
    isFuture,
  };
}

export function formatDurationBreakdown(duration: DurationBreakdown) {
  return `${duration.years} year${duration.years === 1 ? '' : 's'}, ${duration.months} month${duration.months === 1 ? '' : 's'}, ${duration.days} day${duration.days === 1 ? '' : 's'}, ${duration.hours} hour${duration.hours === 1 ? '' : 's'}`;
}

export function formatDurationBreakdownByMode(
  anchorDate: string,
  mode: DurationCountMode,
  referenceDate: Date = new Date(),
  language: 'en' | 'my' = 'en'
) {
  const duration = getDurationBreakdownFromAnchor(anchorDate, referenceDate);

  if (mode === 'yearly') {
    if (language === 'my') {
      return `${duration.years} နှစ်၊ ${duration.months} လ၊ ${duration.days} ရက်၊ ${duration.hours} နာရီ`;
    }
    return formatDurationBreakdown(duration);
  }

  if (mode === 'monthly') {
    const totalMonths = duration.years * 12 + duration.months;
    if (language === 'my') return `${totalMonths} လ၊ ${duration.days} ရက်၊ ${duration.hours} နာရီ`;
    return `${totalMonths} month${totalMonths === 1 ? '' : 's'}, ${duration.days} day${duration.days === 1 ? '' : 's'}, ${duration.hours} hour${duration.hours === 1 ? '' : 's'}`;
  }

  const anchorMoment = getAnchorMoment(anchorDate);
  const earlierDate = duration.isFuture ? referenceDate : anchorMoment;
  const laterDate = duration.isFuture ? anchorMoment : referenceDate;
  const totalHours = Math.max(0, differenceInHours(laterDate, earlierDate));
  const totalDays = Math.floor(totalHours / 24);
  const remainingHours = totalHours % 24;
  if (language === 'my') return `${totalDays} ရက်၊ ${remainingHours} နာရီ`;

  return `${totalDays} day${totalDays === 1 ? '' : 's'}, ${remainingHours} hour${remainingHours === 1 ? '' : 's'}`;
}

export function getNextOccurrenceDate(
  event: Pick<EventRecord, 'anchorDate' | 'recurrence'>,
  today: string,
  leapDayPolicy: LeapDayPolicy = DEFAULT_LEAP_DAY_POLICY
) {
  if (compareDateOnly(today, event.anchorDate) <= 0) {
    return event.anchorDate;
  }

  const anchor = parseDateOnly(event.anchorDate);
  const current = parseDateOnly(today);

  if (!anchor || !current) {
    throw new Error('Invalid date when resolving next occurrence');
  }

  if (event.recurrence === 'monthly') {
    const currentMonthOccurrence = resolveMonthlyOccurrenceDate(
      event.anchorDate,
      current.year,
      current.month
    );
    if (compareDateOnly(currentMonthOccurrence, today) >= 0) {
      return currentMonthOccurrence;
    }

    const nextMonthYear = current.month === 12 ? current.year + 1 : current.year;
    const nextMonth = current.month === 12 ? 1 : current.month + 1;
    return resolveMonthlyOccurrenceDate(event.anchorDate, nextMonthYear, nextMonth);
  }

  const currentYearOccurrence = resolveOccurrenceDate(event.anchorDate, current.year, leapDayPolicy);
  if (compareDateOnly(currentYearOccurrence, today) >= 0) {
    return currentYearOccurrence;
  }

  return resolveOccurrenceDate(event.anchorDate, current.year + 1, leapDayPolicy);
}

export function getPreviousOccurrenceDate(
  event: Pick<EventRecord, 'anchorDate' | 'recurrence'>,
  today: string,
  leapDayPolicy: LeapDayPolicy = DEFAULT_LEAP_DAY_POLICY
) {
  if (compareDateOnly(today, event.anchorDate) < 0) {
    return null;
  }

  if (compareDateOnly(today, event.anchorDate) === 0) {
    return event.anchorDate;
  }

  const anchor = parseDateOnly(event.anchorDate);
  const current = parseDateOnly(today);

  if (!anchor || !current) {
    throw new Error('Invalid date when resolving previous occurrence');
  }

  if (event.recurrence === 'monthly') {
    const currentMonthOccurrence = resolveMonthlyOccurrenceDate(
      event.anchorDate,
      current.year,
      current.month
    );
    if (compareDateOnly(currentMonthOccurrence, today) <= 0) {
      return currentMonthOccurrence;
    }

    const previousMonthYear = current.month === 1 ? current.year - 1 : current.year;
    const previousMonth = current.month === 1 ? 12 : current.month - 1;
    return resolveMonthlyOccurrenceDate(event.anchorDate, previousMonthYear, previousMonth);
  }

  if (current.year === anchor.year) {
    return event.anchorDate;
  }

  const currentYearOccurrence = resolveOccurrenceDate(event.anchorDate, current.year, leapDayPolicy);
  if (compareDateOnly(currentYearOccurrence, today) <= 0) {
    return currentYearOccurrence;
  }

  return resolveOccurrenceDate(event.anchorDate, current.year - 1, leapDayPolicy);
}

export function getEventComputedValues(
  event: EventRecord,
  today: string,
  leapDayPolicy: LeapDayPolicy = DEFAULT_LEAP_DAY_POLICY
): EventComputedValues {
  const nextOccurrenceDate = getNextOccurrenceDate(event, today, leapDayPolicy);
  const previousOccurrenceDate = getPreviousOccurrenceDate(event, today, leapDayPolicy);
  const nextOccurrenceYear = parseDateOnly(nextOccurrenceDate)?.year ?? 0;
  const nextOccurrenceMonth = parseDateOnly(nextOccurrenceDate)?.month ?? 0;
  const anchorYear = parseDateOnly(event.anchorDate)?.year ?? 0;
  const anchorMonth = parseDateOnly(event.anchorDate)?.month ?? 0;
  const milestone = Math.max(0, nextOccurrenceYear - anchorYear);
  const monthMilestone = Math.max(
    0,
    (nextOccurrenceYear - anchorYear) * 12 + (nextOccurrenceMonth - anchorMonth)
  );

  return {
    nextOccurrenceDate,
    previousOccurrenceDate,
    daysUntil: differenceInDays(nextOccurrenceDate, today),
    daysSinceLastOccurrence: previousOccurrenceDate
      ? Math.max(0, differenceInDays(today, previousOccurrenceDate))
      : 0,
    turningAge: event.type === 'birthday' ? milestone : null,
    anniversaryYearCount:
      event.type === 'anniversary' && event.recurrence === 'yearly' ? milestone : null,
    anniversaryMonthCount:
      event.type === 'anniversary' && event.recurrence === 'monthly'
        ? monthMilestone
        : null,
    homeBucket: getHomeBucket(nextOccurrenceDate, today),
  };
}
