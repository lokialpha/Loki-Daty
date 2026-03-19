import { useCallback, useState } from 'react';

import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { DEFAULT_SETTINGS } from '../../src/db/bootstrap';
import { isReleasedSQLiteHandleError } from '../../src/db/errors';
import { Page } from '../../src/components/page';
import { SectionCard } from '../../src/components/section-card';
import {
  exportBackupAndShareAsync,
  importBackupAsync,
  pickBackupFileAsync,
} from '../../src/features/backup/service';
import { FormField } from '../../src/features/events/components/form-field';
import {
  applyReminderDefaultsToExistingEvents,
  getSettingsSnapshot,
  refreshNotificationPermissionStatus,
  repairReminderSchedules,
  updateAppearancePreference,
  updateLeapDayPolicy,
  updateReminderDefaults,
} from '../../src/features/events/data/service';
import type {
  AppearancePreference,
  ReminderPresetDraft,
  SettingsRecord,
} from '../../src/features/events/domain/types';
import {
  createReminderPresetDrafts,
  formatReminderPreset,
  parseReminderPresetDrafts,
} from '../../src/lib/notifications/presets';
import { useTheme } from '../../src/theme/provider';
import { radius, spacing, type ThemeColors } from '../../src/theme/tokens';

const APPEARANCE_OPTIONS: Array<{
  label: string;
  value: AppearancePreference;
}> = [
  { label: 'System', value: 'system' },
  { label: 'Light', value: 'light' },
  { label: 'Dark', value: 'dark' },
];

const DEVELOPER_LINKS = [
  {
    label: 'GitHub',
    icon: 'logo-github',
    url: 'https://github.com/lokialpha',
  },
  {
    label: 'Portfolio',
    icon: 'globe-outline',
    url: 'https://lokialpha.site/',
  },
  {
    label: 'Facebook',
    icon: 'logo-facebook',
    url: 'https://www.facebook.com/accofadam',
  },
] as const;

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const { colors, resolvedColorScheme, setPreference: setThemePreference } = useTheme();
  const styles = createStyles(colors);
  const [settings, setSettings] = useState<SettingsRecord | null>(null);
  const [defaultRemindersEnabled, setDefaultRemindersEnabled] = useState(
    DEFAULT_SETTINGS.defaultRemindersEnabled
  );
  const [reminderPresetDrafts, setReminderPresetDrafts] = useState<ReminderPresetDraft[]>(
    createReminderPresetDrafts(DEFAULT_SETTINGS.defaultReminderPresets)
  );
  const [loading, setLoading] = useState(true);
  const [savingDefaults, setSavingDefaults] = useState(false);
  const [applyingDefaults, setApplyingDefaults] = useState(false);
  const [repairing, setRepairing] = useState(false);
  const [exportingBackup, setExportingBackup] = useState(false);
  const [importingBackup, setImportingBackup] = useState(false);
  const [updatingAppearance, setUpdatingAppearance] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function load() {
        try {
          setLoading(true);
          await refreshNotificationPermissionStatus(db);
          const nextSettings = await getSettingsSnapshot(db);
          if (active) {
            applySettingsSnapshot(nextSettings);
            setFormError(null);
            setLoading(false);
          }
        } catch (error) {
          if (!isReleasedSQLiteHandleError(error)) {
            console.error(error);
          }

          if (active) {
            setLoading(false);
          }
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
    setThemePreference(nextSettings.appearancePreference);
  }

  function updateReminderDraft(
    index: number,
    field: 'daysBefore' | 'timeLocal',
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

  async function handleLeapDayPolicyChange(policy: SettingsRecord['leapDayPolicy']) {
    setLoading(true);
    try {
      const nextSettings = await updateLeapDayPolicy(db, policy);
      applySettingsSnapshot(nextSettings);
    } finally {
      setLoading(false);
    }
  }

  async function handleAppearancePreferenceChange(preference: AppearancePreference) {
    if (settings?.appearancePreference === preference) {
      return;
    }

    setUpdatingAppearance(true);
    try {
      const nextSettings = await updateAppearancePreference(db, preference);
      applySettingsSnapshot(nextSettings);
    } catch (error) {
      if (!isReleasedSQLiteHandleError(error)) {
        console.error(error);
        Alert.alert(
          'Unable to update color mode',
          error instanceof Error ? error.message : 'The color mode could not be updated.'
        );
      }
    } finally {
      setUpdatingAppearance(false);
    }
  }

  async function handleSaveReminderDefaults() {
    const parsed = parseReminderPresetDrafts(reminderPresetDrafts);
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
      Alert.alert(
        'Reminder defaults saved',
        'New events and reminder-enabled edits will use the updated preset schedule.'
      );
    } finally {
      setSavingDefaults(false);
    }
  }

  async function handleApplyReminderDefaults() {
    setApplyingDefaults(true);
    try {
      const result = await applyReminderDefaultsToExistingEvents(db);
      const nextSettings = await getSettingsSnapshot(db);
      applySettingsSnapshot(nextSettings);

      if (result.updatedCount === 0) {
        Alert.alert(
          'No reminder-enabled events',
          'There were no existing events with reminders enabled to update.'
        );
        return;
      }

      const message =
        result.permissionStatus === 'granted'
          ? `Applied the current reminder defaults to ${result.updatedCount} event${
              result.updatedCount === 1 ? '' : 's'
            }.`
          : `Updated ${result.updatedCount} event${
              result.updatedCount === 1 ? '' : 's'
            }, but notification permission is not granted so local schedules could not be created.`;

      Alert.alert('Reminder defaults applied', message);
    } finally {
      setApplyingDefaults(false);
    }
  }

  async function handleRepairSchedules() {
    setRepairing(true);
    try {
      const repairedCount = await repairReminderSchedules(db, {
        forceRescheduleAll: true,
      });
      Alert.alert(
        'Reminder sync complete',
        repairedCount === 0
          ? 'No reminder schedules needed to be repaired.'
          : `Repaired reminder schedules for ${repairedCount} event${
              repairedCount === 1 ? '' : 's'
            }.`
      );
      applySettingsSnapshot(await getSettingsSnapshot(db));
    } finally {
      setRepairing(false);
    }
  }

  async function handleExportBackup() {
    setExportingBackup(true);
    try {
      const result = await exportBackupAndShareAsync(db);
      if (!result.canShare) {
        Alert.alert(
          'Backup exported',
          `Saved ${result.eventCount} event${
            result.eventCount === 1 ? '' : 's'
          } to ${result.fileName}.\nFile: ${result.fileUri}`
        );
      }
    } finally {
      setExportingBackup(false);
    }
  }

  async function runImportBackup() {
    setImportingBackup(true);
    try {
      const pickedBackup = await pickBackupFileAsync();
      if (!pickedBackup) {
        return;
      }

      const result = await importBackupAsync(db, pickedBackup.payload);
      const nextSettings = await getSettingsSnapshot(db);
      applySettingsSnapshot(nextSettings);
      Alert.alert(
        'Backup imported',
        `Imported ${result.eventCount} event${result.eventCount === 1 ? '' : 's'} and ${result.reminderCount} reminder${result.reminderCount === 1 ? '' : 's'} from ${pickedBackup.fileName}.`
      );
    } catch (error) {
      Alert.alert(
        'Import failed',
        error instanceof Error ? error.message : 'The selected backup could not be imported.'
      );
    } finally {
      setImportingBackup(false);
    }
  }

  function handleImportBackupPress() {
    Alert.alert(
      'Import backup',
      'This will replace all current local events, reminders, and settings with the selected backup file.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Choose Backup File',
          onPress: () => {
            void runImportBackup();
          },
        },
      ]
    );
  }

  async function handleOpenDeveloperLink(label: string, url: string) {
    try {
      await Linking.openURL(url);
    } catch (error) {
      Alert.alert(
        `Unable to open ${label}`,
        error instanceof Error ? error.message : 'This link could not be opened.'
      );
    }
  }

  if (loading || !settings) {
    return (
      <Page title="Settings" subtitle="Loading app settings and reminder status.">
        <SectionCard
          eyebrow="Loading"
          title="Reading settings"
          description="The local settings row is being loaded from SQLite."
        />
      </Page>
    );
  }

  const resolvedModeLabel = resolvedColorScheme === 'dark' ? 'Dark' : 'Light';
  const appearanceStatusText =
    settings.appearancePreference === 'system'
      ? `System mode follows your device. Right now that resolves to ${resolvedModeLabel}.`
      : `The app is locked to ${settings.appearancePreference === 'dark' ? 'Dark' : 'Light'} mode.`;
  const permissionStatusLabel =
    settings.notificationPermissionStatus === 'granted'
      ? 'Granted'
      : settings.notificationPermissionStatus === 'denied'
        ? 'Denied'
        : 'Undetermined';
  const permissionBadgeStyle =
    settings.notificationPermissionStatus === 'granted'
      ? styles.statusBadgeGranted
      : settings.notificationPermissionStatus === 'denied'
        ? styles.statusBadgeDenied
        : styles.statusBadgePending;
  const permissionBadgeTextStyle =
    settings.notificationPermissionStatus === 'denied'
      ? styles.statusBadgeTextDanger
      : styles.statusBadgeText;

  return (
    <Page
      title="Settings"
      subtitle="Manage app behavior, reminders, and local data."
      showHero={false}
    >
      <View style={styles.groupList}>
        <View style={styles.groupSection}>
          <Text style={styles.groupLabel}>Display</Text>
          <View style={styles.groupCard}>
            <View style={styles.groupItem}>
              <Text style={styles.settingLabel}>Color mode</Text>
              <Text style={styles.settingHint}>{appearanceStatusText}</Text>
              <View style={styles.optionRow}>
                {APPEARANCE_OPTIONS.map((option) => {
                  const selected = settings.appearancePreference === option.value;

                  return (
                    <Pressable
                      key={option.value}
                      disabled={updatingAppearance}
                      onPress={() => {
                        void handleAppearancePreferenceChange(option.value);
                      }}
                      style={[
                        styles.optionButton,
                        selected ? styles.optionButtonActive : styles.optionButtonIdle,
                        updatingAppearance ? styles.optionButtonDisabled : null,
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          selected ? styles.optionTextActive : styles.optionTextIdle,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        </View>

        <View style={styles.groupSection}>
          <Text style={styles.groupLabel}>Notifications & Reminders</Text>
          <View style={styles.groupCard}>
            <View style={styles.groupItem}>
              <View style={styles.reminderToggleRow}>
                <View style={styles.reminderToggleText}>
                  <Text style={styles.settingLabel}>Reminders on by default</Text>
                  <Text style={styles.settingHint}>
                    New events can still disable reminders before saving.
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

            <View style={styles.groupDivider} />

            <View style={styles.groupItem}>
              <Text style={styles.settingLabel}>Default reminder presets</Text>
              <Text style={styles.settingHint}>
                These defaults are used for new events and whenever you resave an event
                with reminders enabled.
              </Text>

              <View style={styles.editorList}>
                {reminderPresetDrafts.map((draft, index) => (
                  <View key={`reminder-${index}`} style={styles.editorCard}>
                    <Text style={styles.editorTitle}>Reminder {index + 1}</Text>
                    <View style={styles.editorRow}>
                      <View style={styles.editorField}>
                        <FormField
                          hint="0 means same day"
                          keyboardType="number-pad"
                          label="Days before"
                          onChangeText={(value) => {
                            updateReminderDraft(index, 'daysBefore', value);
                          }}
                          value={draft.daysBefore}
                        />
                      </View>
                      <View style={styles.editorField}>
                        <FormField
                          autoCapitalize="none"
                          autoCorrect={false}
                          hint="24-hour HH:MM"
                          keyboardType="numbers-and-punctuation"
                          label="Time"
                          onChangeText={(value) => {
                            updateReminderDraft(index, 'timeLocal', value);
                          }}
                          value={draft.timeLocal}
                        />
                      </View>
                    </View>
                  </View>
                ))}
              </View>

              {formError ? <Text style={styles.formError}>{formError}</Text> : null}

              <View style={styles.previewList}>
                {settings.defaultReminderPresets.map((preset) => (
                  <Text key={`${preset.sortOrder}-${preset.timeLocal}`} style={styles.previewText}>
                    Saved now: {formatReminderPreset(preset)}
                  </Text>
                ))}
              </View>

              <Pressable
                disabled={savingDefaults}
                onPress={() => {
                  void handleSaveReminderDefaults();
                }}
                style={[styles.primaryButton, savingDefaults ? styles.primaryButtonDisabled : null]}
              >
                <Text style={styles.primaryButtonText}>
                  {savingDefaults ? 'Saving Reminder Defaults...' : 'Save Reminder Defaults'}
                </Text>
              </Pressable>
            </View>

            <View style={styles.groupDivider} />

            <View style={styles.groupItem}>
              <View style={styles.statusRow}>
                <View style={styles.statusCopy}>
                  <Text style={styles.settingLabel}>Permission status</Text>
                  <Text style={styles.settingHint}>
                    Permission is required to schedule local device reminders.
                  </Text>
                </View>
                <View style={[styles.statusBadge, permissionBadgeStyle]}>
                  <Text style={[styles.statusBadgeTextBase, permissionBadgeTextStyle]}>
                    {permissionStatusLabel}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.groupSection}>
          <Text style={styles.groupLabel}>Calendar Rules</Text>
          <View style={styles.groupCard}>
            <View style={styles.groupItem}>
              <Text style={styles.settingLabel}>Feb 29 handling</Text>
              <Text style={styles.settingHint}>
                This controls how recurring Feb 29 birthdays and anniversaries are
                calculated in non-leap years.
              </Text>
              <View style={styles.optionRow}>
                <Pressable
                  onPress={() => {
                    void handleLeapDayPolicyChange('march_1');
                  }}
                  style={[
                    styles.optionButton,
                    settings.leapDayPolicy === 'march_1'
                      ? styles.optionButtonActive
                      : styles.optionButtonIdle,
                  ]}
                >
                  <Text
                    style={[
                      styles.optionText,
                      settings.leapDayPolicy === 'march_1'
                        ? styles.optionTextActive
                        : styles.optionTextIdle,
                    ]}
                  >
                    March 1
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    void handleLeapDayPolicyChange('feb_28');
                  }}
                  style={[
                    styles.optionButton,
                    settings.leapDayPolicy === 'feb_28'
                      ? styles.optionButtonActive
                      : styles.optionButtonIdle,
                  ]}
                >
                  <Text
                    style={[
                      styles.optionText,
                      settings.leapDayPolicy === 'feb_28'
                        ? styles.optionTextActive
                        : styles.optionTextIdle,
                    ]}
                  >
                    February 28
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.groupSection}>
          <Text style={styles.groupLabel}>Data & Maintenance</Text>
          <View style={styles.groupCard}>
            <View style={styles.groupItem}>
              <Text style={styles.settingLabel}>Backup</Text>
              <Text style={styles.settingHint}>
                Create a JSON backup of your local events, reminders, and settings, or
                restore from a previous backup file.
              </Text>
              <View style={styles.backupActions}>
                <Pressable
                  disabled={exportingBackup}
                  onPress={() => {
                    void handleExportBackup();
                  }}
                  style={[
                    styles.secondaryButton,
                    exportingBackup ? styles.secondaryButtonDisabled : null,
                  ]}
                >
                  <Text style={styles.secondaryButtonText}>
                    {exportingBackup ? 'Exporting Backup...' : 'Export Backup'}
                  </Text>
                </Pressable>

                <Pressable
                  disabled={importingBackup}
                  onPress={handleImportBackupPress}
                  style={[
                    styles.secondaryButton,
                    importingBackup ? styles.secondaryButtonDisabled : null,
                  ]}
                >
                  <Text style={styles.secondaryButtonText}>
                    {importingBackup ? 'Importing Backup...' : 'Import Backup'}
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.groupDivider} />

            <View style={styles.groupItem}>
              <Text style={styles.settingLabel}>Reminder maintenance</Text>
              <Text style={styles.settingHint}>
                Apply the current defaults to existing events or repair scheduled
                reminder entries.
              </Text>
              <View style={styles.backupActions}>
                <Pressable
                  disabled={applyingDefaults}
                  onPress={() => {
                    void handleApplyReminderDefaults();
                  }}
                  style={[
                    styles.secondaryButton,
                    applyingDefaults ? styles.secondaryButtonDisabled : null,
                  ]}
                >
                  <Text style={styles.secondaryButtonText}>
                    {applyingDefaults
                      ? 'Applying Defaults To Existing Events...'
                      : 'Apply Defaults To Existing Events'}
                  </Text>
                </Pressable>

                <Pressable
                  disabled={repairing}
                  onPress={() => {
                    void handleRepairSchedules();
                  }}
                  style={[
                    styles.secondaryButton,
                    repairing ? styles.secondaryButtonDisabled : null,
                  ]}
                >
                  <Text style={styles.secondaryButtonText}>
                    {repairing
                      ? 'Repairing Reminder Schedules...'
                      : 'Repair Reminder Schedules'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.groupSection}>
          <Text style={styles.groupLabel}>Developer</Text>
          <View style={styles.groupCard}>
            <View style={styles.groupItem}>
              <Text style={styles.settingLabel}>Aung Aung</Text>
              <Text style={styles.settingHint}>
                Open the links below to view the developer profile, portfolio, and Facebook page.
              </Text>
              <View style={styles.backupActions}>
                {DEVELOPER_LINKS.map((link) => (
                  <Pressable
                    key={link.label}
                    onPress={() => {
                      void handleOpenDeveloperLink(link.label, link.url);
                    }}
                    style={styles.secondaryButton}
                  >
                    <View style={styles.linkButtonContent}>
                      <View style={styles.linkButtonLabelRow}>
                        <Ionicons
                          color={colors.textPrimary}
                          name={link.icon}
                          size={20}
                          style={styles.linkButtonIcon}
                        />
                        <Text style={styles.secondaryButtonText}>{link.label}</Text>
                      </View>
                      <Ionicons
                        color={colors.textMuted}
                        name="open-outline"
                        size={18}
                        style={styles.linkButtonTrailingIcon}
                      />
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        </View>
      </View>
    </Page>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    groupList: {
      gap: spacing.lg,
    },
    groupSection: {
      gap: spacing.sm,
    },
    groupLabel: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.8,
      textTransform: 'uppercase',
    },
    groupCard: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.lg,
      borderWidth: 1,
      overflow: 'hidden',
    },
    groupItem: {
      gap: spacing.sm,
      padding: spacing.lg,
    },
    groupDivider: {
      backgroundColor: colors.border,
      height: StyleSheet.hairlineWidth,
      marginHorizontal: spacing.lg,
    },
    optionRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    optionButton: {
      alignItems: 'center',
      borderRadius: 999,
      flex: 1,
      minHeight: 48,
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
    },
    optionButtonActive: {
      backgroundColor: colors.accent,
    },
    optionButtonIdle: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.border,
      borderWidth: 1,
    },
    optionButtonDisabled: {
      opacity: 0.7,
    },
    optionText: {
      fontSize: 14,
      fontWeight: '700',
    },
    optionTextActive: {
      color: colors.accentText,
    },
    optionTextIdle: {
      color: colors.textPrimary,
    },
    reminderToggleRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing.md,
      justifyContent: 'space-between',
    },
    reminderToggleText: {
      flex: 1,
      gap: spacing.xs,
    },
    settingLabel: {
      color: colors.textPrimary,
      fontSize: 16,
      fontWeight: '700',
    },
    settingHint: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
    editorList: {
      gap: spacing.md,
      marginTop: spacing.sm,
    },
    editorCard: {
      backgroundColor: colors.warningSoft,
      borderColor: colors.border,
      borderRadius: radius.lg,
      borderWidth: 1,
      gap: spacing.sm,
      padding: spacing.md,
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
    previewList: {
      gap: spacing.xs,
      marginTop: spacing.sm,
    },
    previewText: {
      color: colors.textMuted,
      fontSize: 13,
      lineHeight: 18,
    },
    statusRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing.md,
      justifyContent: 'space-between',
    },
    statusCopy: {
      flex: 1,
      gap: spacing.xs,
    },
    statusBadge: {
      borderRadius: 999,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
    },
    statusBadgeGranted: {
      backgroundColor: colors.customSoft,
    },
    statusBadgeDenied: {
      backgroundColor: colors.dangerSoft,
    },
    statusBadgePending: {
      backgroundColor: colors.accentSoft,
    },
    statusBadgeTextBase: {
      fontSize: 12,
      fontWeight: '700',
    },
    statusBadgeText: {
      color: colors.textPrimary,
    },
    statusBadgeTextDanger: {
      color: colors.danger,
    },
    backupActions: {
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    primaryButton: {
      alignItems: 'center',
      backgroundColor: colors.accent,
      borderRadius: radius.lg,
      minHeight: 54,
      justifyContent: 'center',
      marginTop: spacing.md,
      paddingHorizontal: spacing.lg,
    },
    primaryButtonDisabled: {
      opacity: 0.7,
    },
    primaryButtonText: {
      color: colors.accentText,
      fontSize: 16,
      fontWeight: '700',
      textAlign: 'center',
    },
    secondaryButton: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.lg,
      borderWidth: 1,
      minHeight: 54,
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
    },
    secondaryButtonDisabled: {
      opacity: 0.7,
    },
    linkButtonContent: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      width: '100%',
    },
    linkButtonLabelRow: {
      alignItems: 'center',
      flexDirection: 'row',
      flexShrink: 1,
    },
    linkButtonIcon: {
      marginRight: spacing.sm,
    },
    linkButtonTrailingIcon: {
      marginLeft: spacing.sm,
    },
    secondaryButtonText: {
      color: colors.textPrimary,
      fontSize: 16,
      fontWeight: '700',
    },
    formError: {
      color: colors.danger,
      fontSize: 14,
      fontWeight: '600',
      marginTop: spacing.sm,
    },
  });
}
