import { useCallback, useState } from 'react';

import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { Page } from '../../src/components/page';
import { FormField } from '../../src/features/events/components/form-field';
import { ReminderDaysPickerField } from '../../src/features/events/components/reminder-days-picker-field';
import { ReminderTimePickerField } from '../../src/features/events/components/reminder-time-picker-field';
import {
  getSettingsSnapshot,
  updateReminderDefaults,
} from '../../src/features/events/data/service';
import type {
  ReminderPresetDraft,
  SettingsRecord,
} from '../../src/features/events/domain/types';
import {
  createReminderPresetDrafts,
  parseReminderPresetDrafts,
} from '../../src/lib/notifications/presets';
import { useTheme } from '../../src/theme/provider';
import { radius, spacing, type ThemeColors } from '../../src/theme/tokens';

export default function ReminderSettingsScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [settings, setSettings] = useState<SettingsRecord | null>(null);
  const [defaultRemindersEnabled, setDefaultRemindersEnabled] = useState(false);
  const [reminderPresetDrafts, setReminderPresetDrafts] = useState<ReminderPresetDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingDefaults, setSavingDefaults] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function load() {
        setLoading(true);
        try {
          const nextSettings = await getSettingsSnapshot(db);
          if (active) {
            applySettingsSnapshot(nextSettings);
            setFormError(null);
            setLoading(false);
          }
        } catch (error) {
          if (active) {
            setLoading(false);
          }

          console.error(error);
          Alert.alert(
            'Unable to load reminder settings',
            error instanceof Error ? error.message : 'The saved reminder defaults could not be read.'
          );
        }
      }

      void load();

      return () => {
        active = false;
      };
    }, [db])
  );

  function applySettingsSnapshot(nextSettings: SettingsRecord) {
    setSettings(nextSettings);
    setDefaultRemindersEnabled(nextSettings.defaultRemindersEnabled);
    setReminderPresetDrafts(createReminderPresetDrafts(nextSettings.defaultReminderPresets));
  }

  function updateReminderDraft(
    index: number,
    field: keyof ReminderPresetDraft,
    value: string
  ) {
    setReminderPresetDrafts((current) =>
      current.map((draft, draftIndex) =>
        draftIndex === index
          ? {
              ...draft,
              [field]: value,
            }
          : draft
      )
    );
  }

  function addReminderDraft() {
    setReminderPresetDrafts((current) => [
      ...current,
      {
        daysBefore: '0',
        timeLocal: current[current.length - 1]?.timeLocal?.trim() || '09:00',
      },
    ]);
  }

  function removeReminderDraft(index: number) {
    if (reminderPresetDrafts.length <= 1) {
      return;
    }

    setReminderPresetDrafts((current) =>
      current.filter((_, draftIndex) => draftIndex !== index)
    );
    setFormError(null);
  }

  async function handleSaveReminderDefaults() {
    const parsed = parseReminderPresetDrafts(reminderPresetDrafts, {
      requireAtLeastOne: true,
    });
    if (!parsed.success) {
      setFormError(parsed.error);
      return;
    }

    setSavingDefaults(true);
    try {
      const nextSettings = await updateReminderDefaults(db, {
        defaultRemindersEnabled,
        reminderPresets: parsed.value,
      });
      applySettingsSnapshot(nextSettings);
      setFormError(null);
      router.back();
    } catch (error) {
      console.error(error);
      Alert.alert(
        'Unable to save reminder settings',
        error instanceof Error ? error.message : 'The reminder defaults could not be saved.'
      );
    } finally {
      setSavingDefaults(false);
    }
  }

  if (loading || !settings) {
    return (
      <Page title="Reminder Settings" subtitle="" showHero={false}>
        <View style={styles.loadingState}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.loadingText}>Loading reminder settings...</Text>
        </View>
      </Page>
    );
  }

  return (
    <Page title="Reminder Settings" subtitle="" showHero={false}>
      <View style={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Default reminders</Text>
          <Text style={styles.sectionHint}>
            New events and reminder-enabled edits use this default schedule.
          </Text>
          <View style={styles.switchRow}>
            <View style={styles.switchCopy}>
              <Text style={styles.settingLabel}>Reminders on by default</Text>
              <Text style={styles.settingHint}>
                Turn this off if you want new events to start without reminders.
              </Text>
            </View>
            <Switch
              onValueChange={setDefaultRemindersEnabled}
              thumbColor={defaultRemindersEnabled ? colors.accent : '#FFFFFF'}
              trackColor={{ false: colors.border, true: colors.accentSoft }}
              value={defaultRemindersEnabled}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Preset schedule</Text>
          <Text style={styles.sectionHint}>
            Edit the reminder times you want to reuse for future events.
          </Text>

          <View style={styles.editorList}>
            {reminderPresetDrafts.map((draft, index) => {
              const canRemove = reminderPresetDrafts.length > 1;

              return (
                <View key={`reminder-${index}`} style={styles.editorCard}>
                  <View style={styles.editorHeader}>
                    <Text style={styles.editorTitle}>Reminder {index + 1}</Text>
                    {canRemove ? (
                      <Pressable
                        onPress={() => {
                          removeReminderDraft(index);
                        }}
                      >
                        <Text style={styles.removeText}>Remove</Text>
                      </Pressable>
                    ) : null}
                  </View>
                  <View style={styles.editorRow}>
                    <View style={styles.editorField}>
                      <FormField label="Days before">
                        <ReminderDaysPickerField
                          onChange={(value) => {
                            updateReminderDraft(index, 'daysBefore', value);
                          }}
                          value={draft.daysBefore}
                        />
                      </FormField>
                    </View>
                    <View style={styles.editorField}>
                      <FormField label="Time">
                        <ReminderTimePickerField
                          onChange={(value) => {
                            updateReminderDraft(index, 'timeLocal', value);
                          }}
                          value={draft.timeLocal}
                        />
                      </FormField>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>

          <Pressable onPress={addReminderDraft} style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>Add Reminder</Text>
          </Pressable>

          {formError ? <Text style={styles.formError}>{formError}</Text> : null}
        </View>

        <Pressable
          disabled={savingDefaults}
          onPress={() => {
            void handleSaveReminderDefaults();
          }}
          style={[styles.primaryButton, savingDefaults ? styles.buttonDisabled : null]}
        >
          <Text style={styles.primaryButtonText}>
            {savingDefaults ? 'Saving Reminder Settings...' : 'Save Reminder Settings'}
          </Text>
        </Pressable>

        <Text style={styles.footerNote}>
          Use Maintenance on the main Settings screen if you want to apply these defaults
          to existing reminder-enabled events.
        </Text>
      </View>
    </Page>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    content: {
      gap: spacing.md,
    },
    section: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.md,
      borderWidth: 1,
      gap: spacing.sm,
      padding: spacing.md,
    },
    sectionTitle: {
      color: colors.textPrimary,
      fontSize: 16,
      fontWeight: '700',
    },
    sectionHint: {
      color: colors.textSecondary,
      fontSize: 13,
      lineHeight: 19,
    },
    switchRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing.md,
      justifyContent: 'space-between',
    },
    switchCopy: {
      flex: 1,
      gap: spacing.xs,
    },
    settingLabel: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '600',
    },
    settingHint: {
      color: colors.textSecondary,
      fontSize: 13,
      lineHeight: 18,
    },
    editorList: {
      gap: spacing.sm,
    },
    editorCard: {
      backgroundColor: colors.surfaceAlt,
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
      fontSize: 14,
      fontWeight: '700',
    },
    removeText: {
      color: colors.danger,
      fontSize: 13,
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
      justifyContent: 'center',
      minHeight: 42,
      paddingHorizontal: spacing.md,
    },
    secondaryButtonText: {
      color: colors.textPrimary,
      fontSize: 14,
      fontWeight: '700',
    },
    primaryButton: {
      alignItems: 'center',
      backgroundColor: colors.accent,
      borderRadius: 999,
      justifyContent: 'center',
      minHeight: 48,
      paddingHorizontal: spacing.md,
    },
    primaryButtonText: {
      color: colors.accentText,
      fontSize: 15,
      fontWeight: '700',
    },
    buttonDisabled: {
      opacity: 0.6,
    },
    formError: {
      color: colors.danger,
      fontSize: 13,
      fontWeight: '600',
    },
    footerNote: {
      color: colors.textMuted,
      fontSize: 13,
      lineHeight: 19,
    },
    loadingState: {
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.xl,
    },
    loadingText: {
      color: colors.textMuted,
      fontSize: 14,
    },
  });
}
