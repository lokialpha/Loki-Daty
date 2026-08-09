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
import { CounterStyleField } from './counter-style-field';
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

    const parsed = validateEventFormValues(values);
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
      setFormError(error instanceof Error ? error.message : 'Unable to save this event.');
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
            label="Title"
            onBlur={onBlur}
            onChangeText={onChange}
            placeholder="Alex"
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
            hint="Optional. Example: Mom, partner, best friend."
            label="Relation"
            onBlur={onBlur}
            onChangeText={onChange}
            placeholder="Mom"
            returnKeyType="next"
            value={value}
          />
        )}
      />

      <Controller
        control={control}
        name="type"
        render={({ field: { value, onChange } }) => (
          <FormField error={errors.type?.message} label="Event type">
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
                ? 'Use YYYY-MM-DD'
                : 'Use the native date picker for this device.'
            }
            label="Anchor date"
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
            label="Notes"
            multiline
            numberOfLines={4}
            onBlur={onBlur}
            onChangeText={onChange}
            placeholder="Optional note"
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
                  <Text style={styles.reminderTitle}>Repeat monthly on this day</Text>
                  <Text style={styles.reminderDescription}>
                    Use this for month anniversaries like 1 month, 2 months, and 3
                    months. If a month does not have this day, Loki uses the last day of
                    that month.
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
        name="counterStyle"
        render={({ field: { value, onChange } }) => (
          <FormField
            error={errors.counterStyle?.message}
            hint="Auto picks the best counter style for the event type and date."
            label="Counter display"
          >
            <CounterStyleField value={value} onChange={onChange} />
          </FormField>
        )}
      />

      <Controller
        control={control}
        name="remindersEnabled"
        render={({ field: { value, onChange } }) => (
          <View style={styles.reminderCard}>
            <View style={styles.reminderRow}>
              <View style={styles.reminderText}>
                <Text style={styles.reminderTitle}>Enable reminders</Text>
                <Text style={styles.reminderDescription}>
                  Customize local one-off notifications for the next{' '}
                  {repeatMonthly ? 'monthly' : 'yearly'} occurrence.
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
                        <Text style={styles.editorTitle}>Reminder {index + 1}</Text>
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
                            Remove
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
                                label="Days before"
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
                                label="Time"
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
                  <Text style={styles.secondaryButtonText}>Add Reminder</Text>
                </Pressable>
              </View>
            ) : (
              <Text style={styles.presetText}>
                Reminders are off. Turn this on when you want custom reminder times for
                this event.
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
        <Text style={styles.submitText}>{submitting ? 'Saving...' : submitLabel}</Text>
      </Pressable>

      {!remindersEnabled ? (
        <Text style={styles.footerNote}>
          Reminders can stay off until the event is saved. You can enable and customize
          them later during edit.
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
      gap: spacing.sm,
    },
    editorField: {
      flex: 1,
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
