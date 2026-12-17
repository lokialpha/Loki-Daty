import { useLanguage } from '../../src/i18n/provider';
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
  const { t, language } = useLanguage();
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
            t("Unable to load reminder settings", "သတိပေးချိန်များ ဖွင့်မရပါ"),
            error instanceof Error ? error.message : t("The saved reminder defaults could not be read.", "သိမ်းထားတဲ့အချိန်တွေကို ဖတ်မရပါ။")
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
      language,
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
        t("Unable to save reminder settings", "သတိပေးချိန်များ သိမ်းမရပါ"),
        error instanceof Error ? error.message : t("The reminder defaults could not be saved.", "မူလသတိပေးချိန်တွေကို သိမ်းမရပါ။")
      );
    } finally {
      setSavingDefaults(false);
    }
  }

  if (loading || !settings) {
    return (
      <Page title={t("Reminder Settings", "သတိပေးချိန်များ")} subtitle="" showHero={false}>
        <View style={styles.loadingState}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.loadingText}>{t("Loading reminder settings...", "ဖွင့်နေသည်…")}</Text>
        </View>
      </Page>
    );
  }

  return (
    <Page title={t("Reminder Settings", "သတိပေးချိန်များ")} subtitle="" showHero={false}>
      <View style={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("Default reminders", "မူလသတိပေးချိန်များ")}</Text>
          <Text style={styles.sectionHint}>
            {t("New events start with these times.", "အသစ်ထည့်တဲ့အခါ ဒီအချိန်တွေကို သုံးပါမယ်။")}
          </Text>
          <View style={styles.switchRow}>
            <View style={styles.switchCopy}>
              <Text style={styles.settingLabel}>{t("Reminders on by default", "ပုံမှန်ဖွင့်ထားရန်")}</Text>
              <Text style={styles.settingHint}>
                {t("Turn this off if you want new events to start without reminders.", "ပိတ်ထားရင် အသစ်ထည့်တဲ့အခါ သတိပေးချက်ကို ကိုယ်တိုင်ဖွင့်ရပါမယ်။")}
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
          <Text style={styles.sectionTitle}>{t("Preset schedule", "အချိန်သတ်မှတ်ရန်")}</Text>
          <Text style={styles.sectionHint}>
            {t("Edit the reminder times you want to reuse for future events.", "နောက်ထပ်သုံးမယ့် အချိန်တွေ ပြင်နိုင်ပါတယ်။")}
          </Text>

          <View style={styles.editorList}>
            {reminderPresetDrafts.map((draft, index) => {
              const canRemove = reminderPresetDrafts.length > 1;

              return (
                <View key={`reminder-${index}`} style={styles.editorCard}>
                  <View style={styles.editorHeader}>
                    <Text style={styles.editorTitle}>{t('Reminder', 'သတိပေးချိန်')} {index + 1}</Text>
                    {canRemove ? (
                      <Pressable
                        onPress={() => {
                          removeReminderDraft(index);
                        }}
                      >
                        <Text style={styles.removeText}>{t("Remove", "ဖယ်ရန်")}</Text>
                      </Pressable>
                    ) : null}
                  </View>
                  <View style={styles.editorRow}>
                    <View style={styles.editorField}>
                      <FormField label={t("Days before", "ကြိုတင်ရက်")}>
                        <ReminderDaysPickerField
                          onChange={(value) => {
                            updateReminderDraft(index, 'daysBefore', value);
                          }}
                          value={draft.daysBefore}
                        />
                      </FormField>
                    </View>
                    <View style={styles.editorField}>
                      <FormField label={t("Time", "အချိန်")}>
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
            <Text style={styles.secondaryButtonText}>{t("Add Reminder", "သတိပေးချိန်ထည့်ရန်")}</Text>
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
            {savingDefaults ? t("Saving Reminder Settings...", "သိမ်းနေသည်…") : t("Save Reminder Settings", "သတိပေးချိန်များသိမ်းရန်")}
          </Text>
        </Pressable>

        <Text style={styles.footerNote}>
          {t('Apply these to existing events in Settings under Maintenance.',
            'လက်ရှိမှတ်တမ်းတွေမှာပါ သုံးဖို့ ဆက်တင်ထဲက ပြုပြင်ထိန်းသိမ်းရေးမှာ ရွေးပါ။')}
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
