import { useLanguage } from '../../../i18n/provider';
import { useEffect, useState } from 'react';
import {
  Controller,
  type Path,
  useFieldArray,
  useForm,
} from 'react-hook-form';
import {
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import type { EventFormData, EventFormValues } from '../domain/types';
import {
  parseReminderPresetDrafts,
} from '../../../lib/notifications/presets';
import { useTheme } from '../../../theme/provider';
import { radius, spacing, type ThemeColors } from '../../../theme/tokens';
import { validateEventFormValues } from '../forms/schema';
import { DatePickerField } from './date-picker-field';
import { EventTypeField } from './event-type-field';
import { FormField } from './form-field';
import { ReminderDaysPickerField } from './reminder-days-picker-field';
import { ReminderTimePickerField } from './reminder-time-picker-field';

type EventFormProps = {
  initialValues: EventFormValues;
  submitLabel: string;
  submitting: boolean;
  onSubmit: (values: EventFormData) => Promise<void>;
};

export function EventForm({
  initialValues,
  submitLabel,
  submitting,
  onSubmit,
}: EventFormProps) {
  const { colors } = useTheme();
  const { t, language } = useLanguage();
  const styles = createStyles(colors);
  const {
    control,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    setValue,
    formState: { errors },
    watch,
  } = useForm<EventFormValues>({
    defaultValues: initialValues,
  });
  const {
    fields: reminderFields,
    append: appendReminderPreset,
    remove: removeReminderPreset,
  } = useFieldArray({
    control,
    name: 'reminderPresets',
  });
  const [formError, setFormError] = useState<string | null>(null);
  const eventType = watch('type');
  const repeatMonthly = watch('repeatMonthly');
  const remindersEnabled = watch('remindersEnabled');
  const reminderPresets = watch('reminderPresets');

  useEffect(() => {
    reset(initialValues);
  }, [initialValues, reset]);

  useEffect(() => {
    if (eventType === 'birthday' && repeatMonthly) {
      setValue('repeatMonthly', false);
    }
  }, [eventType, repeatMonthly, setValue]);

  function addReminderPreset() {
    const lastPreset = reminderPresets[reminderPresets.length - 1];
    appendReminderPreset({
      daysBefore: '0',
      timeLocal: lastPreset?.timeLocal?.trim() || '09:00',
    });
  }

  function removeReminderPresetAt(index: number) {
    if (reminderFields.length <= 1) {
      return;
    }

    removeReminderPreset(index);
    clearErrors('reminderPresets');
    setFormError(null);
  }

  async function submit(values: EventFormValues) {
    clearErrors();
    setFormError(null);

    const parsed = validateEventFormValues(values, language);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const path = issue.path.join('.');
        if (!path) {
          setFormError(issue.message);
          continue;
        }

        setError(path as Path<EventFormValues>, { message: issue.message });
      }
      return;
    }

    const parsedReminderPresets = parsed.data.remindersEnabled
      ? parseReminderPresetDrafts(parsed.data.reminderPresets, {
          requireAtLeastOne: true,
          language,
        })
      : { success: true as const, value: [] };

    if (!parsedReminderPresets.success) {
      if (parsedReminderPresets.field) {
        const fieldPath = `reminderPresets.${parsedReminderPresets.field.index}.${parsedReminderPresets.field.key}`;
        setError(fieldPath as Path<EventFormValues>, {
          message: parsedReminderPresets.error,
        });
      } else {
        setFormError(parsedReminderPresets.error);
      }
      return;
    }

    try {
      await onSubmit({
        ...parsed.data,
        reminderPresets: parsedReminderPresets.value,
      });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : t("Unable to save this event.", "မှတ်တမ်းမသိမ်းနိုင်ပါ။"));
    }
  }

  return (
    <View style={styles.form}>
      <Controller
        control={control}
        name="title"
        render={({ field: { value, onChange, onBlur } }) => (
          <FormField
            autoCapitalize="words"
            error={errors.title?.message}
            label={t("Title", "အမည်")}
            onBlur={onBlur}
            onChangeText={onChange}
            placeholder={t("Alex", "အောင်အောင်")}
            returnKeyType="next"
            value={value}
          />
        )}
      />

      <Controller
        control={control}
        name="relation"
        render={({ field: { value, onChange, onBlur } }) => (
          <FormField
            autoCapitalize="words"
            error={errors.relation?.message}
            hint={t("Optional, e.g. parent or friend.", "မဖြည့်လည်းရပါတယ်။ ဥပမာ မေမေ၊ သူငယ်ချင်း။")}
            label={t("Relation", "တော်စပ်ပုံ")}
            onBlur={onBlur}
            onChangeText={onChange}
            placeholder={t("Mom", "မေမေ")}
            returnKeyType="next"
            value={value}
          />
        )}
      />

      <Controller
        control={control}
        name="type"
        render={({ field: { value, onChange } }) => (
          <FormField error={errors.type?.message} label={t("Event type", "အမျိုးအစား")}>
            <EventTypeField value={value} onChange={onChange} />
          </FormField>
        )}
      />

      <Controller
        control={control}
        name="anchorDate"
        render={({ field: { value, onChange, onBlur } }) => (
          <FormField
            error={errors.anchorDate?.message}
            hint={
              Platform.OS === 'web'
                ? t("Use YYYY-MM-DD", "YYYY-MM-DD ပုံစံသုံးပါ")
                : t("Choose the original date.", "မူလရက်စွဲကို ရွေးပါ။")
            }
            label={t("Start date", "စတင်ရက်")}
          >
            {Platform.OS === 'web' ? (
              <TextInput
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="numbers-and-punctuation"
                onBlur={onBlur}
                onChangeText={onChange}
                placeholder="1996-08-27"
                placeholderTextColor={colors.textMuted}
                style={styles.anchorDateInput}
                value={value}
              />
            ) : (
              <DatePickerField value={value} onChange={onChange} />
            )}
          </FormField>
        )}
      />

      <Controller
        control={control}
        name="notes"
        render={({ field: { value, onChange, onBlur } }) => (
          <FormField
            error={errors.notes?.message}
            label={t("Notes", "မှတ်စု")}
            multiline
            numberOfLines={4}
            onBlur={onBlur}
            onChangeText={onChange}
            placeholder={t("Optional note", "မှတ်စု ရေးနိုင်ပါတယ်")}
            style={styles.notesInput}
            textAlignVertical="top"
            value={value}
          />
        )}
      />

      {eventType !== 'birthday' ? (
        <Controller
          control={control}
          name="repeatMonthly"
          render={({ field: { value, onChange } }) => (
            <View style={styles.reminderCard}>
              <View style={styles.reminderRow}>
                <View style={styles.reminderText}>
                  <Text style={styles.reminderTitle}>{t("Repeat monthly on this day", "ဒီရက်တိုင်း လစဉ်ထပ်လုပ်ရန်")}</Text>
                  <Text style={styles.reminderDescription}>
                    {t('Shorter months use their last day.', 'သတ်မှတ်ရက် မရှိသောလတွင် လကုန်ရက်ကို သုံးပါမယ်။')}
                  </Text>
                  {errors.repeatMonthly?.message ? (
                    <Text style={styles.inlineError}>{errors.repeatMonthly.message}</Text>
                  ) : null}
                </View>
                <Switch
                  onValueChange={onChange}
                  thumbColor={value ? colors.accent : '#FFFFFF'}
                  trackColor={{ false: colors.border, true: colors.accentSoft }}
                  value={value}
                />
              </View>
            </View>
          )}
        />
      ) : null}

      <Controller
        control={control}
        name="remindersEnabled"
        render={({ field: { value, onChange } }) => (
          <View style={styles.reminderCard}>
            <View style={styles.reminderRow}>
              <View style={styles.reminderText}>
                <Text style={styles.reminderTitle}>{t("Enable reminders", "သတိပေးချက် ဖွင့်ရန်")}</Text>
                <Text style={styles.reminderDescription}>
                  {t('Choose when to be reminded.', 'သတိပေးစေချင်တဲ့အချိန် ရွေးပါ။')}
                </Text>
                {errors.reminderPresets?.message ? (
                  <Text style={styles.inlineError}>{errors.reminderPresets.message}</Text>
                ) : null}
              </View>
              <Switch
                onValueChange={onChange}
                thumbColor={value ? colors.accent : '#FFFFFF'}
                trackColor={{ false: colors.border, true: colors.accentSoft }}
                value={value}
              />
            </View>

            {value ? (
              <View style={styles.editorList}>
                {reminderFields.map((field, index) => {
                  const canRemove = reminderFields.length > 1;

                  return (
                    <View key={field.id} style={styles.editorCard}>
                      <View style={styles.editorHeader}>
                        <Text style={styles.editorTitle}>{t('Reminder', 'သတိပေးချိန်')} {index + 1}</Text>
                        <Pressable
                          disabled={!canRemove}
                          onPress={() => {
                            removeReminderPresetAt(index);
                          }}
                          style={!canRemove ? styles.actionButtonDisabled : null}
                        >
                          <Text
                            style={[
                              styles.removeButtonText,
                              !canRemove ? styles.actionButtonTextDisabled : null,
                            ]}
                          >
                            {t("Remove", "ဖယ်ရန်")}
                          </Text>
                        </Pressable>
                      </View>

                      <View style={styles.editorRow}>
                        <View style={styles.editorField}>
                          <Controller
                            control={control}
                            name={`reminderPresets.${index}.daysBefore`}
                            render={({ field: { value, onChange } }) => (
                              <FormField
                                error={errors.reminderPresets?.[index]?.daysBefore?.message}
                                label={t("Days before", "ကြိုတင်ရက်")}
                              >
                                <ReminderDaysPickerField
                                  onChange={onChange}
                                  value={value}
                                />
                              </FormField>
                            )}
                          />
                        </View>

                        <View style={styles.editorField}>
                          <Controller
                            control={control}
                            name={`reminderPresets.${index}.timeLocal`}
                            render={({ field: { value, onChange } }) => (
                              <FormField
                                error={errors.reminderPresets?.[index]?.timeLocal?.message}
                                label={t("Time", "အချိန်")}
                              >
                                <ReminderTimePickerField
                                  onChange={onChange}
                                  value={value}
                                />
                              </FormField>
                            )}
                          />
                        </View>
                      </View>
                    </View>
                  );
                })}

                <Pressable
                  onPress={addReminderPreset}
                  style={styles.secondaryButton}
                >
                  <Text style={styles.secondaryButtonText}>{t("Add Reminder", "သတိပေးချိန်ထည့်ရန်")}</Text>
                </Pressable>
              </View>
            ) : (
              <Text style={styles.presetText}>
                {t('Reminders are off.', 'သတိပေးချက် ပိတ်ထားသည်။')}
              </Text>
            )}
          </View>
        )}
      />

      {formError ? <Text style={styles.formError}>{formError}</Text> : null}

      <Pressable
        disabled={submitting}
        onPress={handleSubmit(submit)}
        style={[styles.submitButton, submitting ? styles.submitButtonDisabled : null]}
      >
        <Text style={styles.submitText}>{submitting ? t("Saving...", "သိမ်းနေသည်…") : submitLabel}</Text>
      </Pressable>

      {!remindersEnabled ? (
        <Text style={styles.footerNote}>
          {t('You can add reminders later.', 'သတိပေးချိန်ကို နောက်မှ ထည့်နိုင်ပါတယ်။')}
        </Text>
      ) : null}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    form: {
      gap: spacing.md,
    },
    notesInput: {
      minHeight: 112,
      paddingTop: spacing.md,
    },
    anchorDateInput: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.md,
      borderWidth: 1,
      color: colors.textPrimary,
      fontSize: 16,
      minHeight: 52,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    reminderCard: {
      backgroundColor: colors.warningSoft,
      borderColor: colors.border,
      borderRadius: radius.lg,
      borderWidth: 1,
      gap: spacing.sm,
      padding: spacing.lg,
    },
    reminderRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing.md,
      justifyContent: 'space-between',
    },
    reminderText: {
      flex: 1,
      gap: spacing.xs,
    },
    reminderTitle: {
      color: colors.textPrimary,
      fontSize: 16,
      fontWeight: '700',
    },
    reminderDescription: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
    editorList: {
      gap: spacing.md,
    },
    editorCard: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.md,
      borderWidth: 1,
      gap: spacing.sm,
      padding: spacing.md,
    },
    editorHeader: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    editorTitle: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '700',
    },
    editorRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    editorField: {
      flexGrow: 1,
      flexBasis: 145,
    },
    secondaryButton: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 999,
      borderWidth: 1,
      minHeight: 46,
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
    },
    secondaryButtonText: {
      color: colors.textPrimary,
      fontSize: 14,
      fontWeight: '700',
    },
    removeButtonText: {
      color: colors.danger,
      fontSize: 13,
      fontWeight: '700',
    },
    actionButtonDisabled: {
      opacity: 0.5,
    },
    actionButtonTextDisabled: {
      color: colors.textMuted,
    },
    presetText: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
    submitButton: {
      alignItems: 'center',
      backgroundColor: colors.accent,
      borderRadius: 999,
      minHeight: 52,
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
    },
    submitButtonDisabled: {
      opacity: 0.7,
    },
    submitText: {
      color: colors.accentText,
      fontSize: 16,
      fontWeight: '700',
    },
    footerNote: {
      color: colors.textMuted,
      fontSize: 13,
      lineHeight: 20,
    },
    formError: {
      color: colors.danger,
      fontSize: 14,
      fontWeight: '600',
    },
    inlineError: {
      color: colors.danger,
      fontSize: 13,
      fontWeight: '600',
      lineHeight: 18,
    },
  });
}
