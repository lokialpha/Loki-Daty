import { differenceInHours, intervalToDuration } from 'date-fns';

import type {
  CounterStyle,
  EventComputedValues,
  EventRecord,
  HomeBucket,
  LeapDayPolicy,
} from '../../features/events/domain/types';
import { DEFAULT_COUNTER_STYLE, DEFAULT_LEAP_DAY_POLICY } from './constants';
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
  minutes: number;
  seconds: number;
  isFuture: boolean;
};

export type DurationCountMode = 'yearly' | 'monthly' | 'daily';

export type CounterDirection = 'elapsed' | 'remaining';

export type ResolvedCounterStyle = Exclude<CounterStyle, 'auto'>;

export type CounterPresentation = {
  direction: CounterDirection;
  style: ResolvedCounterStyle;
  originLabel: 'Started' | 'Starts';
  primaryLine: string | null;
  secondaryLine: string | null;
  needsTicker: boolean;
  breakdown: DurationBreakdown;
  totalDays: number;
};

const COUNTER_STYLES: ReadonlySet<CounterStyle> = new Set([
  'auto',
  'ymd_hms',
  'ymd',
  'dhms',
  'total_days',
  'hidden',
]);

function getAnchorMoment(anchorDate: string) {
  const anchor = parseDateOnly(anchorDate);
  if (!anchor) {
    throw new Error(`Invalid date when resolving duration breakdown: ${anchorDate}`);
  }

  return new Date(anchor.year, anchor.month - 1, anchor.day, 0, 0, 0, 0);
}

function pluralize(value: number, singular: string, plural: string) {
  return `${value} ${value === 1 ? singular : plural}`;
}

function joinUnits(parts: string[]) {
  return parts.join(' · ');
}

function emptyBreakdown(isFuture: boolean): DurationBreakdown {
  return {
    years: 0,
    months: 0,
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isFuture,
  };
}

function buildDirectedInterval(
  anchorDate: string,
  referenceDate: Date,
  direction: CounterDirection
) {
  const anchorMoment = getAnchorMoment(anchorDate);
  const anchorIsFuture = anchorMoment.getTime() > referenceDate.getTime();

  if (direction === 'remaining') {
    if (!anchorIsFuture) {
      return null;
    }

    return { start: referenceDate, end: anchorMoment, isFuture: true as const };
  }

  if (anchorIsFuture) {
    return null;
  }

  return { start: anchorMoment, end: referenceDate, isFuture: false as const };
}

export function normalizeCounterStyle(value: unknown): CounterStyle {
  if (typeof value === 'string' && COUNTER_STYLES.has(value as CounterStyle)) {
    return value as CounterStyle;
  }

  return DEFAULT_COUNTER_STYLE;
}

export function resolveCounterDirection(
  event: Pick<EventRecord, 'type' | 'anchorDate'>,
  referenceDate: Date = new Date()
): CounterDirection {
  if (event.type === 'anniversary' || event.type === 'birthday') {
    return 'elapsed';
  }

  const anchorMoment = getAnchorMoment(event.anchorDate);
  return anchorMoment.getTime() > referenceDate.getTime() ? 'remaining' : 'elapsed';
}

export function getDurationBreakdownFromAnchor(
  anchorDate: string,
  referenceDate: Date = new Date(),
  direction: CounterDirection | 'auto' = 'auto'
): DurationBreakdown {
  const anchorMoment = getAnchorMoment(anchorDate);
  const anchorIsFuture = anchorMoment.getTime() > referenceDate.getTime();
  const resolvedDirection: CounterDirection =
    direction === 'auto' ? (anchorIsFuture ? 'remaining' : 'elapsed') : direction;
  const interval = buildDirectedInterval(anchorDate, referenceDate, resolvedDirection);

  if (!interval) {
    return emptyBreakdown(resolvedDirection === 'remaining' ? false : anchorIsFuture);
  }

  const duration = intervalToDuration({
    start: interval.start,
    end: interval.end,
  });

  return {
    years: duration.years ?? 0,
    months: duration.months ?? 0,
    days: duration.days ?? 0,
    hours: duration.hours ?? 0,
    minutes: duration.minutes ?? 0,
    seconds: duration.seconds ?? 0,
    isFuture: interval.isFuture,
  };
}

export function getTotalDaysFromAnchor(
  anchorDate: string,
  referenceDate: Date = new Date(),
  direction: CounterDirection | 'auto' = 'auto'
) {
  const anchorMoment = getAnchorMoment(anchorDate);
  const anchorIsFuture = anchorMoment.getTime() > referenceDate.getTime();
  const resolvedDirection: CounterDirection =
    direction === 'auto' ? (anchorIsFuture ? 'remaining' : 'elapsed') : direction;
  const interval = buildDirectedInterval(anchorDate, referenceDate, resolvedDirection);

  if (!interval) {
    return 0;
  }

  const totalHours = Math.max(0, differenceInHours(interval.end, interval.start));
  return Math.floor(totalHours / 24);
}

export function getDhmsBreakdownFromAnchor(
  anchorDate: string,
  referenceDate: Date = new Date(),
  direction: CounterDirection | 'auto' = 'auto'
) {
  const anchorMoment = getAnchorMoment(anchorDate);
  const anchorIsFuture = anchorMoment.getTime() > referenceDate.getTime();
  const resolvedDirection: CounterDirection =
    direction === 'auto' ? (anchorIsFuture ? 'remaining' : 'elapsed') : direction;
  const interval = buildDirectedInterval(anchorDate, referenceDate, resolvedDirection);

  if (!interval) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isFuture: resolvedDirection === 'remaining' ? false : anchorIsFuture,
    };
  }

  const totalSeconds = Math.max(
    0,
    Math.floor((interval.end.getTime() - interval.start.getTime()) / 1000)
  );
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;

  return {
    days,
    hours,
    minutes,
    seconds,
    isFuture: interval.isFuture,
  };
}

export function formatDurationBreakdown(duration: DurationBreakdown) {
  return `${duration.years} year${duration.years === 1 ? '' : 's'}, ${duration.months} month${duration.months === 1 ? '' : 's'}, ${duration.days} day${duration.days === 1 ? '' : 's'}, ${duration.hours} hour${duration.hours === 1 ? '' : 's'}`;
}

export function formatDurationBreakdownByMode(
  anchorDate: string,
  mode: DurationCountMode,
  referenceDate: Date = new Date()
) {
  const duration = getDurationBreakdownFromAnchor(anchorDate, referenceDate);

  if (mode === 'yearly') {
    return formatDurationBreakdown(duration);
  }

  if (mode === 'monthly') {
    const totalMonths = duration.years * 12 + duration.months;
    return `${totalMonths} month${totalMonths === 1 ? '' : 's'}, ${duration.days} day${duration.days === 1 ? '' : 's'}, ${duration.hours} hour${duration.hours === 1 ? '' : 's'}`;
  }

  const totalDays = getTotalDaysFromAnchor(anchorDate, referenceDate);
  const anchorMoment = getAnchorMoment(anchorDate);
  const earlierDate = duration.isFuture ? referenceDate : anchorMoment;
  const laterDate = duration.isFuture ? anchorMoment : referenceDate;
  const totalHours = Math.max(0, differenceInHours(laterDate, earlierDate));
  const remainingHours = totalHours % 24;

  return `${totalDays} day${totalDays === 1 ? '' : 's'}, ${remainingHours} hour${remainingHours === 1 ? '' : 's'}`;
}

export function formatCalendarDurationLine(breakdown: Pick<DurationBreakdown, 'years' | 'months' | 'days'>) {
  const parts: string[] = [];

  if (breakdown.years !== 0) {
    parts.push(pluralize(breakdown.years, 'Year', 'Years'));
  }

  if (breakdown.months !== 0) {
    parts.push(pluralize(breakdown.months, 'Month', 'Months'));
  }

  if (breakdown.days !== 0) {
    parts.push(pluralize(breakdown.days, 'Day', 'Days'));
  }

  return parts.length > 0 ? joinUnits(parts) : null;
}

export function formatTimeDurationLine(
  breakdown: Pick<DurationBreakdown, 'hours' | 'minutes' | 'seconds'>
) {
  const parts: string[] = [];

  if (breakdown.hours !== 0) {
    parts.push(pluralize(breakdown.hours, 'Hour', 'Hours'));
  }

  if (breakdown.minutes !== 0) {
    parts.push(pluralize(breakdown.minutes, 'Minute', 'Minutes'));
  }

  if (breakdown.seconds !== 0) {
    parts.push(pluralize(breakdown.seconds, 'Second', 'Seconds'));
  }

  return parts.length > 0 ? joinUnits(parts) : null;
}

export function formatDhmsDurationLine(breakdown: {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}) {
  const parts: string[] = [];

  if (breakdown.days !== 0) {
    parts.push(pluralize(breakdown.days, 'Day', 'Days'));
  }

  if (breakdown.hours !== 0) {
    parts.push(pluralize(breakdown.hours, 'Hour', 'Hours'));
  }

  if (breakdown.minutes !== 0) {
    parts.push(pluralize(breakdown.minutes, 'Minute', 'Minutes'));
  }

  if (breakdown.seconds !== 0) {
    parts.push(pluralize(breakdown.seconds, 'Second', 'Seconds'));
  }

  return parts.length > 0 ? joinUnits(parts) : null;
}

export function resolveCounterStyle(
  event: Pick<EventRecord, 'type' | 'anchorDate' | 'counterStyle'>,
  referenceDate: Date = new Date()
): ResolvedCounterStyle {
  const style = normalizeCounterStyle(event.counterStyle);
  if (style !== 'auto') {
    return style;
  }

  if (event.type === 'anniversary' || event.type === 'birthday') {
    return 'ymd_hms';
  }

  const direction = resolveCounterDirection(event, referenceDate);
  const breakdown = getDurationBreakdownFromAnchor(event.anchorDate, referenceDate, direction);

  if (direction === 'remaining') {
    return breakdown.years > 0 ? 'ymd_hms' : 'dhms';
  }

  if (breakdown.years > 0 || breakdown.months > 0) {
    return 'ymd_hms';
  }

  return 'dhms';
}

export function getCounterPresentation(
  event: Pick<EventRecord, 'type' | 'anchorDate' | 'counterStyle'>,
  referenceDate: Date = new Date()
): CounterPresentation {
  const direction = resolveCounterDirection(event, referenceDate);
  const style = resolveCounterStyle(event, referenceDate);
  const breakdown = getDurationBreakdownFromAnchor(event.anchorDate, referenceDate, direction);
  const totalDays = getTotalDaysFromAnchor(event.anchorDate, referenceDate, direction);
  const originLabel = direction === 'remaining' ? 'Starts' : 'Started';

  if (style === 'hidden') {
    return {
      direction,
      style,
      originLabel,
      primaryLine: null,
      secondaryLine: null,
      needsTicker: false,
      breakdown,
      totalDays,
    };
  }

  if (style === 'total_days') {
    return {
      direction,
      style,
      originLabel,
      primaryLine: `${totalDays.toLocaleString('en-US')} ${totalDays === 1 ? 'Day' : 'Days'}`,
      secondaryLine: null,
      needsTicker: false,
      breakdown,
      totalDays,
    };
  }

  if (style === 'ymd') {
    return {
      direction,
      style,
      originLabel,
      primaryLine: formatCalendarDurationLine(breakdown) ?? '0 Days',
      secondaryLine: null,
      needsTicker: false,
      breakdown,
      totalDays,
    };
  }

  if (style === 'ymd_hms') {
    const primaryLine = formatCalendarDurationLine(breakdown);
    const secondaryLine = formatTimeDurationLine(breakdown);

    return {
      direction,
      style,
      originLabel,
      primaryLine: primaryLine ?? (secondaryLine ? null : '0 Seconds'),
      secondaryLine,
      needsTicker: true,
      breakdown,
      totalDays,
    };
  }

  const dhms = getDhmsBreakdownFromAnchor(event.anchorDate, referenceDate, direction);

  return {
    direction,
    style,
    originLabel,
    primaryLine: formatDhmsDurationLine(dhms) ?? '0 Seconds',
    secondaryLine: null,
    needsTicker: true,
    breakdown,
    totalDays,
  };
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
