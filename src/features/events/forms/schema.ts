import { z } from 'zod';

import type { CounterStyle, EventFormValues } from '../domain/types';
import { isValidDateOnly } from '../../../lib/dates/date-only';

export const eventFormSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(80, 'Keep the title under 80 characters'),
  relation: z.string().max(60, 'Keep the relation under 60 characters'),
  type: z.enum(['birthday', 'anniversary', 'custom']),
  anchorDate: z.string().refine(isValidDateOnly, 'Use YYYY-MM-DD'),
  notes: z.string().max(500, 'Keep notes under 500 characters'),
  repeatMonthly: z.boolean(),
  counterStyle: z.enum(['auto', 'ymd_hms', 'ymd', 'dhms', 'total_days', 'hidden']),
  remindersEnabled: z.boolean(),
  reminderPresets: z.array(
    z.object({
      daysBefore: z.string(),
      timeLocal: z.string(),
    })
  ),
}).superRefine((values, context) => {
  if (values.type === 'birthday' && values.repeatMonthly) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['repeatMonthly'],
      message: 'Birthdays stay yearly. Monthly repeat is only for anniversaries and custom events.',
    });
  }

  if (values.remindersEnabled && values.reminderPresets.length === 0) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['reminderPresets'],
      message: 'Add at least one reminder preset or turn reminders off.',
    });
  }
});

export function validateEventFormValues(values: EventFormValues) {
  return eventFormSchema.safeParse({
    ...values,
    title: values.title.trim(),
    relation: values.relation.trim(),
    notes: values.notes.trim(),
    reminderPresets: values.reminderPresets.map((preset) => ({
      daysBefore: preset.daysBefore.trim(),
      timeLocal: preset.timeLocal.trim(),
    })),
  });
}
