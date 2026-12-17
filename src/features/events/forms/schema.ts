import { type Language, translator } from '../../../i18n/format';
import { z } from 'zod';

import type { EventFormValues } from '../domain/types';
import { isValidDateOnly } from '../../../lib/dates/date-only';

function createEventFormSchema(language: Language) {
  const t = translator(language);
  return z.object({
    title: z.string().trim().min(1, t("Title is required", "အမည်ထည့်ပါ။")).max(80, t("Keep the title under 80 characters", "အမည်ကို စာလုံး ၈၀ ထက် မကျော်ပါစေနဲ့။")),
    relation: z.string().max(60, t("Keep the relation under 60 characters", "တော်စပ်ပုံကို စာလုံး ၆၀ ထက် မကျော်ပါစေနဲ့။")),
    type: z.enum(['birthday', 'anniversary', 'custom']),
    anchorDate: z.string().refine(isValidDateOnly, t("Use YYYY-MM-DD", "ရက်စွဲအမှန် ရွေးပါ။ YYYY-MM-DD ပုံစံသုံးပါ။")),
    notes: z.string().max(500, t("Keep notes under 500 characters", "မှတ်စုကို စာလုံး ၅၀၀ ထက် မကျော်ပါစေနဲ့။")),
    repeatMonthly: z.boolean(),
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
        message: t("Birthdays stay yearly. Monthly repeat is only for anniversaries and custom events.", "မွေးနေ့ကို နှစ်စဉ်သာ သတ်မှတ်နိုင်ပါတယ်။"),
      });
    }

    if (values.remindersEnabled && values.reminderPresets.length === 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['reminderPresets'],
        message: t("Add at least one reminder preset or turn reminders off.", "သတိပေးချိန် တစ်ခုထည့်ပါ သို့မဟုတ် သတိပေးချက်ပိတ်ပါ။"),
      });
    }
  });
}

const schemas = { en: createEventFormSchema('en'), my: createEventFormSchema('my') };
export const eventFormSchema = schemas.en;

export function validateEventFormValues(values: EventFormValues, language: Language = 'en') {
  return schemas[language].safeParse({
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
