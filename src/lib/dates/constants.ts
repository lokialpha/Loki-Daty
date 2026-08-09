import type { CounterStyle, LeapDayPolicy } from '../../features/events/domain/types';

export const STORAGE_DATE_FORMAT = 'yyyy-MM-dd';
export const DEFAULT_LEAP_DAY_POLICY: LeapDayPolicy = 'march_1';
export const DEFAULT_RECURRENCE = 'yearly' as const;
export const DEFAULT_COUNTER_STYLE: CounterStyle = 'auto';
