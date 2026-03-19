import { addDays, differenceInCalendarDays, format } from 'date-fns';

import { STORAGE_DATE_FORMAT } from './constants';

type DateParts = {
  year: number;
  month: number;
  day: number;
};

export function parseDateOnly(value: string): DateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const candidate = new Date(year, month - 1, day, 12, 0, 0, 0);

  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

export function isValidDateOnly(value: string) {
  return parseDateOnly(value) !== null;
}

export function parseTimeLocal(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) {
    return null;
  }

  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }

  return { hour, minute };
}

export function isValidTimeLocal(value: string) {
  return parseTimeLocal(value) !== null;
}

export function localDateFromDateOnly(value: string) {
  const parsed = parseDateOnly(value);
  if (!parsed) {
    throw new Error(`Invalid date-only value: ${value}`);
  }

  return new Date(parsed.year, parsed.month - 1, parsed.day, 12, 0, 0, 0);
}

export function formatDateOnly(date: Date) {
  return format(
    new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0, 0),
    STORAGE_DATE_FORMAT
  );
}

export function formatDisplayDate(value: string) {
  return format(localDateFromDateOnly(value), 'MMM d, yyyy');
}

export function todayDateOnly() {
  return formatDateOnly(new Date());
}

export function compareDateOnly(left: string, right: string) {
  return differenceInCalendarDays(localDateFromDateOnly(left), localDateFromDateOnly(right));
}

export function differenceInDays(left: string, right: string) {
  return differenceInCalendarDays(localDateFromDateOnly(left), localDateFromDateOnly(right));
}

export function shiftDateOnly(value: string, amount: number) {
  return formatDateOnly(addDays(localDateFromDateOnly(value), amount));
}

export function combineDateAndTime(value: string, timeLocal: string) {
  const date = localDateFromDateOnly(value);
  const time = parseTimeLocal(timeLocal);

  if (!time) {
    throw new Error(`Invalid local time value: ${timeLocal}`);
  }

  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    time.hour,
    time.minute,
    0,
    0
  );
}
