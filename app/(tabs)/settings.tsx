import { useCallback, useRef, useState } from 'react';

import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  ActivityIndicator,
  Alert,
  Linking as NativeLinking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Page } from '../../src/components/page';
import { isReleasedSQLiteHandleError } from '../../src/db/errors';
import {
  exportBackupAndShareAsync,
  importBackupAsync,
  pickBackupFileAsync,
} from '../../src/features/backup/service';
import {
  applyReminderDefaultsToExistingEvents,
  getSettingsSnapshot,
  refreshNotificationPermissionStatus,
  repairReminderSchedules,
  updateAppearancePreference,
  updateLeapDayPolicy,
} from '../../src/features/events/data/service';
import type { AppearancePreference, ReminderPreset, SettingsRecord } from '../../src/features/events/domain/types';
import { ensureNotificationPermissionAsync } from '../../src/lib/notifications/service';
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
    url: 'https://github.com/lokialpha',
  },
  {
    label: 'Portfolio',
    url: 'https://lokialpha.site/',
  },
  {
    label: 'Facebook',
    url: 'https://www.facebook.com/accofadam',
  },
] as const;

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const { colors, resolvedColorScheme, setPreference: setThemePreference } = useTheme();
  const styles = createStyles(colors);
  const [settings, setSettings] = useState<SettingsRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [exportingBackup, setExportingBackup] = useState(false);
  const [importingBackup, setImportingBackup] = useState(false);
  const [applyingDefaults, setApplyingDefaults] = useState(false);
  const [repairing, setRepairing] = useState(false);
  const [updatingAppearance, setUpdatingAppearance] = useState(false);
  const [updatingLeapDayPolicy, setUpdatingLeapDayPolicy] = useState(false);
  const [updatingNotificationPermission, setUpdatingNotificationPermission] = useState(false);
  const notificationSettingsReturnPendingRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function load() {
        try {
          setLoading(true);
          await refreshNotificationPermissionStatus(db);
          let nextSettings = await getSettingsSnapshot(db);
          let repairedCount: number | null = null;

          if (notificationSettingsReturnPendingRef.current) {
            notificationSettingsReturnPendingRef.current = false;

            if (nextSettings.notificationPermissionStatus === 'granted') {
              repairedCount = await repairReminderSchedules(db, {
                forceRescheduleAll: true,
              });
              nextSettings = await getSettingsSnapshot(db);
            }
          }

          if (active) {
            applySettingsSnapshot(nextSettings);
            setLoading(false);

            if (repairedCount !== null) {
              Alert.alert(
                'Notifications enabled',
                repairedCount === 0
                  ? 'Notification access is on. Existing reminder schedules were already in sync.'
                  : `Notification access is on. Rebuilt reminder schedules for ${repairedCount} event${
                      repairedCount === 1 ? '' : 's'
                    }.`
              );
            }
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
    setThemePreference(nextSettings.appearancePreference);
  }

  async function syncReminderSchedulesAfterPermissionGrant(showAlert: boolean) {
    const repairedCount = await repairReminderSchedules(db, {
      forceRescheduleAll: true,
    });
    applySettingsSnapshot(await getSettingsSnapshot(db));

    if (!showAlert) {
      return;
    }

    Alert.alert(
      'Notifications enabled',
      repairedCount === 0
        ? 'Notification access is on. Existing reminder schedules were already in sync.'
        : `Notification access is on. Rebuilt reminder schedules for ${repairedCount} event${
            repairedCount === 1 ? '' : 's'
          }.`
    );
  }

  async function handleOpenNotificationSettings() {
    try {
      notificationSettingsReturnPendingRef.current = true;
      await NativeLinking.openSettings();
    } catch (error) {
      notificationSettingsReturnPendingRef.current = false;
      Alert.alert(
        'Unable to open settings',
        error instanceof Error
          ? error.message
          : 'The system notification settings could not be opened.'
      );
    }
  }

  async function handleNotificationPermissionAction() {
    setUpdatingNotificationPermission(true);
    try {
      const permissionStatus = await ensureNotificationPermissionAsync();

      if (permissionStatus === 'granted') {
        await syncReminderSchedulesAfterPermissionGrant(true);
        return;
      }

      await refreshNotificationPermissionStatus(db);
      applySettingsSnapshot(await getSettingsSnapshot(db));

      Alert.alert(
        'Notifications are off',
        'Allow notification access for Loki - Daty in system settings if you want local reminder schedules to fire.',
        [
          {
            text: 'Cancel',
            style: 'cancel',
          },
          {
            text: 'Open Settings',
            onPress: () => {
              void handleOpenNotificationSettings();
            },
          },
        ]
      );
    } catch (error) {
      Alert.alert(
        'Unable to update notification access',
        error instanceof Error
          ? error.message
          : 'Notification permission could not be updated right now.'
      );
    } finally {
      setUpdatingNotificationPermission(false);
    }
  }

  async function handleAppearancePreferenceChange(preference: AppearancePreference) {
    if (!settings || settings.appearancePreference === preference) {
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

  async function handleLeapDayPolicyChange(policy: SettingsRecord['leapDayPolicy']) {
    if (!settings || settings.leapDayPolicy === policy) {
      return;
    }

    setUpdatingLeapDayPolicy(true);
    try {
      const nextSettings = await updateLeapDayPolicy(db, policy);
      applySettingsSnapshot(nextSettings);
    } finally {
      setUpdatingLeapDayPolicy(false);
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
      <Page title="Settings" subtitle="" safeAreaEdges={['left', 'right']} showHero={false}>
        <View style={styles.loadingState}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.loadingText}>Loading settings...</Text>
        </View>
      </Page>
    );
  }

  const resolvedModeLabel = resolvedColorScheme === 'dark' ? 'Dark' : 'Light';
  const appearanceStatusText =
    settings.appearancePreference === 'system'
      ? `Follows your device. Right now that resolves to ${resolvedModeLabel}.`
      : `${settings.appearancePreference === 'dark' ? 'Dark' : 'Light'} mode is locked in.`;
  const permissionStatusLabel =
    settings.notificationPermissionStatus === 'granted'
      ? 'Granted'
      : settings.notificationPermissionStatus === 'denied'
        ? 'Denied'
        : 'Undetermined';
  const reminderSummary = buildReminderSummary(
    settings.defaultReminderPresets,
    settings.defaultRemindersEnabled
  );

  return (
    <Page title="Settings" subtitle="" safeAreaEdges={['left', 'right']} showHero={false}>
      <View style={styles.groupList}>
        <View style={styles.groupSection}>
          <Text style={styles.groupLabel}>Display</Text>
          <View style={styles.sectionPanel}>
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

        <View style={styles.groupSection}>
          <Text style={styles.groupLabel}>Reminders</Text>
          <View style={styles.listPanel}>
            <Pressable
              onPress={() => {
                router.push('/settings/reminders');
              }}
              style={styles.listRow}
            >
              <View style={styles.listCopy}>
                <Text style={styles.rowTitle}>Default reminder schedule</Text>
                <Text style={styles.rowDescription}>{reminderSummary}</Text>
              </View>
              <View style={styles.rowInlineAction}>
                <Text style={styles.rowActionText}>Edit</Text>
                <Ionicons color={colors.textMuted} name="chevron-forward" size={16} />
              </View>
            </Pressable>

            <View style={styles.divider} />

            <View style={styles.listRowStatic}>
              <View style={styles.listCopy}>
                <Text style={styles.rowTitle}>Permission status</Text>
                <Text style={styles.rowDescription}>
                  Needed for scheduled local notifications.
                </Text>
              </View>
              <Text
                style={[
                  styles.rowStatusText,
                  settings.notificationPermissionStatus === 'denied'
                    ? styles.rowStatusTextDanger
                    : null,
                ]}
              >
                {permissionStatusLabel}
              </Text>
            </View>

            {settings.notificationPermissionStatus !== 'granted' ? (
              <>
                <View style={styles.divider} />
                <Pressable
                  disabled={updatingNotificationPermission}
                  onPress={() => {
                    void handleNotificationPermissionAction();
                  }}
                  style={[
                    styles.listRow,
                    updatingNotificationPermission ? styles.rowDisabled : null,
                  ]}
                >
                  <View style={styles.listCopy}>
                    <Text style={styles.rowTitle}>Enable notifications</Text>
                    <Text style={styles.rowDescription}>
                      Ask the operating system for notification access or jump to app
                      settings if access was already denied.
                    </Text>
                  </View>
                  <Text style={styles.rowActionText}>
                    {updatingNotificationPermission ? 'Working...' : 'Open'}
                  </Text>
                </Pressable>
              </>
            ) : null}
          </View>
        </View>

        <View style={styles.groupSection}>
          <Text style={styles.groupLabel}>Data</Text>
          <View style={styles.listPanel}>
            <Pressable
              disabled={exportingBackup}
              onPress={() => {
                void handleExportBackup();
              }}
              style={[styles.listRow, exportingBackup ? styles.rowDisabled : null]}
            >
              <View style={styles.listCopy}>
                <Text style={styles.rowTitle}>Export backup</Text>
                <Text style={styles.rowDescription}>
                  Save your local events, reminders, and settings as JSON.
                </Text>
              </View>
              <Text style={styles.rowActionText}>
                {exportingBackup ? 'Working...' : 'Open'}
              </Text>
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              disabled={importingBackup}
              onPress={handleImportBackupPress}
              style={[styles.listRow, importingBackup ? styles.rowDisabled : null]}
            >
              <View style={styles.listCopy}>
                <Text style={styles.rowTitle}>Import backup</Text>
                <Text style={styles.rowDescription}>
                  Replace current local data with a previous backup file.
                </Text>
              </View>
              <Text style={styles.rowActionText}>
                {importingBackup ? 'Working...' : 'Open'}
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.groupSection}>
          <Text style={styles.groupLabel}>Maintenance</Text>
          <View style={styles.sectionPanel}>
            <Text style={styles.settingLabel}>Feb 29 handling</Text>
            <Text style={styles.settingHint}>
              Choose how recurring Feb 29 events behave in non-leap years.
            </Text>
            <View style={styles.optionRow}>
              <Pressable
                disabled={updatingLeapDayPolicy}
                onPress={() => {
                  void handleLeapDayPolicyChange('march_1');
                }}
                style={[
                  styles.optionButton,
                  settings.leapDayPolicy === 'march_1'
                    ? styles.optionButtonActive
                    : styles.optionButtonIdle,
                  updatingLeapDayPolicy ? styles.optionButtonDisabled : null,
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
                disabled={updatingLeapDayPolicy}
                onPress={() => {
                  void handleLeapDayPolicyChange('feb_28');
                }}
                style={[
                  styles.optionButton,
                  settings.leapDayPolicy === 'feb_28'
                    ? styles.optionButtonActive
                    : styles.optionButtonIdle,
                  updatingLeapDayPolicy ? styles.optionButtonDisabled : null,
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

          <View style={styles.listPanel}>
            <Pressable
              disabled={applyingDefaults}
              onPress={() => {
                void handleApplyReminderDefaults();
              }}
              style={[styles.listRow, applyingDefaults ? styles.rowDisabled : null]}
            >
              <View style={styles.listCopy}>
                <Text style={styles.rowTitle}>Apply reminder defaults</Text>
                <Text style={styles.rowDescription}>
                  Push the current default schedule to existing reminder-enabled events.
                </Text>
              </View>
              <Text style={styles.rowActionText}>
                {applyingDefaults ? 'Working...' : 'Run'}
              </Text>
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              disabled={repairing}
              onPress={() => {
                void handleRepairSchedules();
              }}
              style={[styles.listRow, repairing ? styles.rowDisabled : null]}
            >
              <View style={styles.listCopy}>
                <Text style={styles.rowTitle}>Repair reminder schedules</Text>
                <Text style={styles.rowDescription}>
                  Rebuild local reminder schedules if notifications drift out of sync.
                </Text>
              </View>
              <Text style={styles.rowActionText}>
                {repairing ? 'Working...' : 'Run'}
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.groupSection}>
          <Text style={styles.groupLabel}>Developer</Text>
          <Text style={styles.groupCaption}>Aung Aung</Text>
          <View style={styles.listPanel}>
            {DEVELOPER_LINKS.map((link, index) => (
              <View key={link.label}>
                <Pressable
                  onPress={() => {
                    void handleOpenDeveloperLink(link.label, link.url);
                  }}
                  style={styles.listRow}
                >
                  <View style={styles.listCopy}>
                    <Text style={styles.rowTitle}>{link.label}</Text>
                  </View>
                  <Ionicons color={colors.textMuted} name="open-outline" size={16} />
                </Pressable>
                {index < DEVELOPER_LINKS.length - 1 ? <View style={styles.divider} /> : null}
              </View>
            ))}
          </View>
        </View>

        <View style={styles.aboutFooter}>
          <Text style={styles.aboutTitle}>About App</Text>
          <Text style={styles.aboutVersion}>Version 0.1.0</Text>
        </View>
      </View>
    </Page>
  );
}

function formatCompactReminderPreset(preset: ReminderPreset) {
  return `${preset.daysBefore} day${preset.daysBefore === 1 ? '' : 's'} before, ${preset.timeLocal}`;
}

function buildReminderSummary(presets: ReminderPreset[], enabled: boolean) {
  const summary = presets.map(formatCompactReminderPreset).join(' • ');
  return enabled ? `On by default. ${summary}` : `Off by default. ${summary}`;
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    groupList: {
      gap: spacing.md,
    },
    groupSection: {
      gap: spacing.xs,
    },
    groupLabel: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.8,
      textTransform: 'uppercase',
    },
    groupCaption: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
    sectionPanel: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.md,
      borderWidth: 1,
      gap: spacing.sm,
      padding: spacing.md,
    },
    listPanel: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.md,
      borderWidth: 1,
      overflow: 'hidden',
    },
    divider: {
      backgroundColor: colors.border,
      height: StyleSheet.hairlineWidth,
      marginLeft: spacing.md,
    },
    settingLabel: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '700',
    },
    settingHint: {
      color: colors.textSecondary,
      fontSize: 13,
      lineHeight: 19,
    },
    optionRow: {
      flexDirection: 'row',
      gap: spacing.xs,
      marginTop: spacing.xs,
    },
    optionButton: {
      alignItems: 'center',
      borderRadius: 999,
      flex: 1,
      justifyContent: 'center',
      minHeight: 38,
      paddingHorizontal: spacing.sm,
    },
    optionButtonActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
      borderWidth: 1,
    },
    optionButtonIdle: {
      backgroundColor: colors.surfaceAlt,
      borderColor: colors.border,
      borderWidth: 1,
    },
    optionButtonDisabled: {
      opacity: 0.6,
    },
    optionText: {
      fontSize: 13,
      fontWeight: '700',
    },
    optionTextActive: {
      color: colors.accentText,
    },
    optionTextIdle: {
      color: colors.textPrimary,
    },
    listRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing.sm,
      justifyContent: 'space-between',
      minHeight: 58,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    listRowStatic: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing.sm,
      justifyContent: 'space-between',
      minHeight: 58,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    listCopy: {
      flex: 1,
      gap: 2,
      paddingRight: spacing.sm,
    },
    rowTitle: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '600',
    },
    rowDescription: {
      color: colors.textSecondary,
      fontSize: 13,
      lineHeight: 18,
    },
    rowActionText: {
      color: colors.accent,
      fontSize: 13,
      fontWeight: '700',
    },
    rowInlineAction: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: 2,
    },
    rowStatusText: {
      color: colors.textPrimary,
      fontSize: 13,
      fontWeight: '700',
    },
    rowStatusTextDanger: {
      color: colors.danger,
    },
    rowDisabled: {
      opacity: 0.6,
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
    aboutFooter: {
      alignItems: 'center',
      gap: 2,
      paddingBottom: spacing.sm,
      paddingTop: spacing.xs,
    },
    aboutTitle: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    aboutVersion: {
      color: colors.textSecondary,
      fontSize: 14,
      fontWeight: '600',
    },
  });
}
