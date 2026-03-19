import type { ReminderPreset } from '../../features/events/domain/types';

export const DEFAULT_REMINDERS_ENABLED = false;

export const NOTIFICATION_COPY = {
  permissionTitle: 'Enable reminders',
  permissionBody: 'Loki - Daty can schedule local reminders for your saved dates.',
};

export const DEFAULT_REMINDER_PRESETS = [
  {
    daysBefore: 3,
    timeLocal: '09:00',
    sortOrder: 0,
  },
  {
    daysBefore: 1,
    timeLocal: '22:00',
    sortOrder: 1,
  },
] satisfies ReadonlyArray<ReminderPreset>;
