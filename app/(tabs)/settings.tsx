import Constants from 'expo-constants';
import { dayOffset, translator } from '../../src/i18n/format';
import { getLanguage, useLanguage } from '../../src/i18n/provider';
import { useCallback, useState } from 'react';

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
import { subscribeRuntimeSync } from '../../src/features/app/runtime-sync';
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
import type { AppearancePreference, SettingsRecord } from '../../src/features/events/domain/types';
import { ensureNotificationPermissionAsync } from '../../src/lib/notifications/service';
import { useTheme } from '../../src/theme/provider';
import { radius, spacing, type ThemeColors } from '../../src/theme/tokens';

const APPEARANCE_OPTIONS = ['system', 'light', 'dark'] as const;

const DEVELOPER_LINKS = [
  {
    label: 'GitHub',
    url: 'https://github.com/lokialpha',
  },
  {
    label: 'Portfolio',
    url: 'https://aungaung.org/',
  },
  {
    label: 'Facebook',
    url: 'https://www.facebook.com/accofadam',
  },
] as const;

function showPermissionResult(count: number) {
  const t = translator(getLanguage());
  Alert.alert(
    t('Notifications enabled', 'အသိပေးခွင့်ရပါပြီ'),
    t(`Notification access is on. Events checked: ${count}.`,
      `အသိပေးခွင့် ဖွင့်ထားပါပြီ။ မှတ်တမ်း ${count} ခု စစ်ပြီးပါပြီ။`)
  );
}

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const { colors, resolvedColorScheme, setPreference: setThemePreference } = useTheme();
  const { t, language, setLanguage } = useLanguage();
  const styles = createStyles(colors);
  const appearanceLabels = {
    system: t('System', 'ဖုန်းအတိုင်း'),
    light: t('Light', 'အလင်း'),
    dark: t('Dark', 'အမှောင်'),
  };
  const [settings, setSettings] = useState<SettingsRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [exportingBackup, setExportingBackup] = useState(false);
  const [importingBackup, setImportingBackup] = useState(false);
  const [applyingDefaults, setApplyingDefaults] = useState(false);
  const [repairing, setRepairing] = useState(false);
  const [updatingAppearance, setUpdatingAppearance] = useState(false);
  const [updatingLeapDayPolicy, setUpdatingLeapDayPolicy] = useState(false);
  const [updatingNotificationPermission, setUpdatingNotificationPermission] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      let loadId = 0;

      async function load() {
        const id = ++loadId;
        try {
          const nextSettings = await getSettingsSnapshot(db);
          if (active && id === loadId) {
            setSettings(nextSettings);
            setLoadError(false);
            setLoading(false);
          }
        } catch (error) {
          if (!isReleasedSQLiteHandleError(error)) {
            console.error(error);
          }

          if (active && id === loadId) {
            setLoadError(true);
            setLoading(false);
          }
        }
      }

      setLoading(true);
      void load();
      const unsubscribe = subscribeRuntimeSync(() => {
        void load();
      });

      return () => {
        active = false;
        unsubscribe();
      };
    }, [db, loadAttempt])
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

    showPermissionResult(repairedCount);
  }

  async function handleOpenNotificationSettings() {
    try {
      await NativeLinking.openSettings();
    } catch (error) {
      Alert.alert(
        t("Unable to open settings", "ဆက်တင်ဖွင့်မရပါ"),
        error instanceof Error
          ? error.message
          : t("The system notification settings could not be opened.", "ဖုန်းအသိပေးချက် ဆက်တင်ဖွင့်မရပါ။")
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
        t("Notifications are off", "အသိပေးချက် ပိတ်ထားသည်"),
        t("Allow notification access for Loki - Daty in system settings if you want local reminder schedules to fire.", "သတိပေးချက်ရဖို့ ဖုန်းဆက်တင်ထဲမှာ Loki - Daty ကို အသိပေးခွင့်ပေးပါ။"),
        [
          {
            text: t("Cancel", "မလုပ်တော့ပါ"),
            style: 'cancel',
          },
          {
            text: t("Open Settings", "ဆက်တင်ဖွင့်ရန်"),
            onPress: () => {
              void handleOpenNotificationSettings();
            },
          },
        ]
      );
    } catch (error) {
      Alert.alert(
        t("Unable to update notification access", "အသိပေးခွင့် ပြင်မရပါ"),
        error instanceof Error
          ? error.message
          : t("Notification permission could not be updated right now.", "ခဏနေမှ ထပ်စမ်းပါ။")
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
          t("Unable to update color mode", "အရောင်ပုံစံ ပြင်မရပါ"),
          error instanceof Error ? error.message : t("The color mode could not be updated.", "အရောင်ပုံစံကို မပြောင်းနိုင်ပါ။")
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
          t("No reminder-enabled events", "သတိပေးချက်ဖွင့်ထားတဲ့ မှတ်တမ်းမရှိပါ"),
          t("There were no existing events with reminders enabled to update.", "ပြင်ဖို့ သတိပေးချိန် မရှိသေးပါ။")
        );
        return;
      }

      const message = t(`Updated events: ${result.updatedCount}.`, `မှတ်တမ်း ${result.updatedCount} ခု ပြင်ပြီးပါပြီ။`) +
        (result.permissionStatus === 'granted' ? '' : t(' Enable notifications to receive alerts.', ' အသိပေးခွင့် ဖွင့်ပါ။'));

      Alert.alert(t("Reminder defaults applied", "မူလသတိပေးချိန် သုံးပြီးပါပြီ"), message);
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
        t("Reminder sync complete", "သတိပေးချိန် စစ်ပြီးပါပြီ"),
        t(`Events processed: ${repairedCount}.`, `မှတ်တမ်း ${repairedCount} ခု စစ်ပြီးပါပြီ။`)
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
          t("Backup exported", "မိတ္တူသိမ်းပြီးပါပြီ"),
          t(`Saved ${result.eventCount} events`, `မှတ်တမ်း ${result.eventCount} ခု သိမ်းပြီးပါပြီ`) + '\n' + result.fileUri
        );
      }
    } catch (error) {
      Alert.alert(
        t('Could not export backup', 'မိတ္တူထုတ်မရပါ'),
        error instanceof Error ? error.message : t('Try again.', 'ထပ်စမ်းကြည့်ပါ။')
      );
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

      const { fileName, payload } = pickedBackup;
      const replace = await new Promise<boolean>((resolve) => {
        Alert.alert(
          t('Restore this backup?', 'ဒီမိတ္တူကို ပြန်ထည့်မလား။'),
          fileName + '\n\n' + t(
            'Restore ' + payload.events.length + ' events and replace the current data?',
            'မှတ်တမ်း ' + payload.events.length + ' ခု ပြန်ထည့်ပြီး လက်ရှိအချက်အလက်တွေကို အစားထိုးမလား။'
          ) + '\n\n' + (payload.capsules === undefined
            ? t('Your current Time Capsules will be kept.', 'လက်ရှိ အမှတ်တရသေတ္တာတွေ မပျက်ပါဘူး။')
            : t(`Replaces current Time Capsules with ${payload.capsules.length} from this backup.`,
              `လက်ရှိ အမှတ်တရသေတ္တာတွေကို မိတ္တူထဲက ${payload.capsules.length} ခုနဲ့ အစားထိုးပါမယ်။`)),
          [
            { text: t('Cancel', 'မလုပ်တော့ပါ'), style: 'cancel', onPress: () => resolve(false) },
            { text: t('Replace and restore', 'အစားထိုးမည်'), style: 'destructive', onPress: () => resolve(true) },
          ],
          { cancelable: true, onDismiss: () => resolve(false) }
        );
      });
      if (!replace) return;

      const result = await importBackupAsync(db, pickedBackup);
      const nextSettings = await getSettingsSnapshot(db);
      applySettingsSnapshot(nextSettings);
      const summary = t(
        'Restored ' + result.eventCount + ' events and ' + result.reminderCount + ' reminders.',
        'မှတ်တမ်း ' + result.eventCount + ' ခုနဲ့ သတိပေးချိန် ' + result.reminderCount + ' ခု ပြန်ထည့်ပြီးပါပြီ။'
      );
      const reminderWarning = result.reminderSyncFailed
        ? '\n\n' + t('Run Repair reminder schedules in Settings.', 'ဆက်တင်ထဲမှာ သတိပေးချိန်တွေ ပြန်စီစဉ်ပါ။')
        : '';
      Alert.alert(t('Backup imported', 'မိတ္တူပြန်ထည့်ပြီးပါပြီ'), summary + reminderWarning);
    } catch (error) {
      Alert.alert(
        t("Import failed", "ပြန်ထည့်မရပါ"),
        error instanceof Error ? error.message : t("The selected backup could not be imported.", "ရွေးထားတဲ့မိတ္တူကို ပြန်ထည့်မရပါ။")
      );
    } finally {
      setImportingBackup(false);
    }
  }

  async function handleOpenDeveloperLink(label: string, url: string) {
    try {
      await Linking.openURL(url);
    } catch (error) {
      Alert.alert(
        t(`Unable to open ${label}`, `${label} ဖွင့်မရပါ`),
        error instanceof Error ? error.message : t("This link could not be opened.", "ဒီလင့်ခ်ကို ဖွင့်မရပါ။")
      );
    }
  }

  if (loading || loadError || !settings) {
    return (
      <Page title={t("Settings", "ဆက်တင်")} subtitle="" safeAreaEdges={['left', 'right']} showHero={false}>
        <View style={styles.loadingState}>
          {loading ? (
            <>
              <ActivityIndicator color={colors.accent} />
              <Text style={styles.loadingText}>{t('Loading settings...', 'ဆက်တင်ဖွင့်နေသည်…')}</Text>
            </>
          ) : (
            <>
              <Text style={styles.loadingText}>{t('Could not load settings.', 'ဆက်တင်ကို ဖွင့်မရပါ။')}</Text>
              <Pressable accessibilityRole="button" onPress={() => setLoadAttempt((attempt) => attempt + 1)}>
                <Text style={styles.rowActionText}>{t('Try again', 'ထပ်စမ်းရန်')}</Text>
              </Pressable>
            </>
          )}
        </View>
      </Page>
    );
  }

  const appearanceStatusText = settings.appearancePreference === 'system'
    ? t('Follows your device', 'ဖုန်းအတိုင်း') + ' · ' + appearanceLabels[resolvedColorScheme]
    : appearanceLabels[settings.appearancePreference];
  const permissionStatusLabel =
    settings.notificationPermissionStatus === 'granted'
      ? t("Granted", "ခွင့်ပြုပြီး")
      : settings.notificationPermissionStatus === 'denied'
        ? t("Denied", "ခွင့်မပြု")
        : t("Undetermined", "မသိရသေး");
  const reminderSummary = [
    settings.defaultRemindersEnabled ? t('On', 'ဖွင့်') : t('Off', 'ပိတ်'),
    ...settings.defaultReminderPresets.map((preset) =>
      dayOffset(preset.daysBefore, language) + ' · ' + preset.timeLocal),
  ].join(' / ');

  return (
    <Page title={t("Settings", "ဆက်တင်")} subtitle="" safeAreaEdges={['left', 'right']} showHero={false}>
      <View style={styles.groupList}>
        <View style={[styles.sectionPanel, { backgroundColor: colors.customSoft }]}>
          <View style={styles.languageHeader}>
            <Ionicons name="language" color={colors.custom} size={24} />
            <Text style={styles.settingLabel}>Language · ဘာသာစကား</Text>
          </View>
          <View style={styles.optionRow}>
            {(['en', 'my'] as const).map((code) => {
              const checked = language === code;
              return (
                <Pressable key={code} accessibilityRole="radio" accessibilityState={{ checked }}
                  style={[styles.optionButton, checked ? styles.optionButtonActive : styles.optionButtonIdle]}
                  onPress={() => {
                    try {
                      setLanguage(code);
                    } catch {
                      Alert.alert(t('Could not save language', 'ဘာသာစကားကို မသိမ်းနိုင်ပါ'));
                    }
                  }}>
                  <Text style={[styles.optionText, checked ? styles.optionTextActive : styles.optionTextIdle]}>
                    {code === 'en' ? 'English' : 'မြန်မာ'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.settingHint}>
            {t('New notifications use this language. Existing alerts keep their original text.',
              'အသစ်စီစဉ်မယ့် သတိပေးချက်တွေမှာ ဒီဘာသာစကားကို သုံးပါမယ်။ ရှိပြီးသားစာတွေ မပြောင်းပါ။')}
          </Text>
        </View>
        <View style={styles.groupSection}>
          <Text style={styles.groupLabel}>{t("Display", "မျက်နှာပြင်")}</Text>
          <View style={styles.sectionPanel}>
            <Text style={styles.settingLabel}>{t("Color mode", "အရောင်ပုံစံ")}</Text>
            <Text style={styles.settingHint}>{appearanceStatusText}</Text>
            <View style={styles.optionRow}>
              {APPEARANCE_OPTIONS.map((option) => {
                const selected = settings.appearancePreference === option;

                return (
                  <Pressable
                    key={option}
                    disabled={updatingAppearance}
                    onPress={() => {
                      void handleAppearancePreferenceChange(option);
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
                      {appearanceLabels[option]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        <View style={styles.groupSection}>
          <Text style={styles.groupLabel}>{t("Reminders", "သတိပေးချက်များ")}</Text>
          <View style={styles.listPanel}>
            <Pressable
              onPress={() => {
                router.push('/settings/reminders');
              }}
              style={styles.listRow}
            >
              <View style={styles.listCopy}>
                <Text style={styles.rowTitle}>{t("Default reminder schedule", "မူလသတိပေးချိန်များ")}</Text>
                <Text style={styles.rowDescription}>{reminderSummary}</Text>
              </View>
              <View style={styles.rowInlineAction}>
                <Text style={styles.rowActionText}>{t("Edit", "ပြင်ရန်")}</Text>
                <Ionicons color={colors.textMuted} name="chevron-forward" size={16} />
              </View>
            </Pressable>

            <View style={styles.divider} />

            <View style={styles.listRowStatic}>
              <View style={styles.listCopy}>
                <Text style={styles.rowTitle}>{t("Permission status", "အသိပေးခွင့်")}</Text>
                <Text style={styles.rowDescription}>
                  {t("Needed for scheduled local notifications.", "သတိပေးချက်ရဖို့ လိုအပ်ပါတယ်။")}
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
                    <Text style={styles.rowTitle}>{t("Enable notifications", "အသိပေးချက်ဖွင့်ရန်")}</Text>
                    <Text style={styles.rowDescription}>
                      {t('Allow reminders in your device settings.', 'ဖုန်းဆက်တင်မှာ အသိပေးခွင့် ဖွင့်ပါ။')}
                    </Text>
                  </View>
                  <Text style={styles.rowActionText}>
                    {updatingNotificationPermission ? t("Working...", "လုပ်နေသည်…") : t("Open", "ဖွင့်ရန်")}
                  </Text>
                </Pressable>
              </>
            ) : null}
          </View>
        </View>

        <View style={styles.groupSection}>
          <Text style={styles.groupLabel}>{t("Data", "အချက်အလက်")}</Text>
          <View style={styles.listPanel}>
            <Pressable
              disabled={exportingBackup || importingBackup}
              onPress={() => {
                void handleExportBackup();
              }}
              style={[styles.listRow, exportingBackup ? styles.rowDisabled : null]}
            >
              <View style={styles.listCopy}>
                <Text style={styles.rowTitle}>{t("Export backup", "မိတ္တူသိမ်းရန်")}</Text>
                <Text style={styles.rowDescription}>
                  {t('Save events, reminders and photos as a ZIP.', 'မှတ်တမ်း၊ သတိပေးချိန်နဲ့ ဓာတ်ပုံတွေကို ZIP ဖိုင်နဲ့ သိမ်းပါ။')}
                </Text>
              </View>
              <Text style={styles.rowActionText}>
                {exportingBackup ? t("Working...", "လုပ်နေသည်…") : t("Open", "ဖွင့်ရန်")}
              </Text>
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              disabled={importingBackup || exportingBackup}
              onPress={() => { void runImportBackup(); }}
              style={[styles.listRow, importingBackup ? styles.rowDisabled : null]}
            >
              <View style={styles.listCopy}>
                <Text style={styles.rowTitle}>{t("Import backup", "မိတ္တူပြန်ထည့်ရန်")}</Text>
                <Text style={styles.rowDescription}>
                  {t('Restore a Loki - Daty ZIP or JSON backup.', 'Loki - Daty ZIP သို့မဟုတ် JSON မိတ္တူ ပြန်ထည့်ပါ။')}
                </Text>
              </View>
              <Text style={styles.rowActionText}>
                {importingBackup ? t("Working...", "လုပ်နေသည်…") : t("Open", "ဖွင့်ရန်")}
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.groupSection}>
          <Text style={styles.groupLabel}>{t("Maintenance", "ပြုပြင်ထိန်းသိမ်းရေး")}</Text>
          <View style={styles.sectionPanel}>
            <Text style={styles.settingLabel}>{t("Feb 29 handling", "ဖေဖော်ဝါရီ ၂၉ ရက်")}</Text>
            <Text style={styles.settingHint}>
              {t("Choose how recurring Feb 29 events behave in non-leap years.", "ရက်ထပ်နှစ် မဟုတ်ရင် ဘယ်ရက်သုံးမလဲ ရွေးပါ။")}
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
                  {t("March 1", "မတ် ၁")}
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
                  {t("February 28", "ဖေဖော်ဝါရီ ၂၈")}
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
                <Text style={styles.rowTitle}>{t("Apply reminder defaults", "မူလသတိပေးချိန် သုံးရန်")}</Text>
                <Text style={styles.rowDescription}>
                  {t("Push the current default schedule to existing reminder-enabled events.", "သတိပေးချက်ဖွင့်ထားတဲ့ မှတ်တမ်းတွေမှာ မူလအချိန်ကို အစားထိုးပါ။")}
                </Text>
              </View>
              <Text style={styles.rowActionText}>
                {applyingDefaults ? t("Working...", "လုပ်နေသည်…") : t("Run", "လုပ်ရန်")}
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
                <Text style={styles.rowTitle}>{t("Repair reminder schedules", "သတိပေးချိန်များ ပြန်စီစဉ်ရန်")}</Text>
                <Text style={styles.rowDescription}>
                  {t("Rebuild local reminder schedules if notifications drift out of sync.", "သတိပေးချိန် လွဲနေရင် ပြန်စီစဉ်ပါ။")}
                </Text>
              </View>
              <Text style={styles.rowActionText}>
                {repairing ? t("Working...", "လုပ်နေသည်…") : t("Run", "လုပ်ရန်")}
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.groupSection}>
          <Text style={styles.groupLabel}>{t("Developer", "ဖန်တီးသူ")}</Text>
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
          <Text style={styles.aboutTitle}>{t("About App", "အက်ပ်အကြောင်း")}</Text>
          <Text style={styles.aboutVersion}>{t('Version', 'ဗားရှင်း')} {Constants.expoConfig?.version}</Text>
        </View>
      </View>
    </Page>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    languageHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    groupList: {
      gap: spacing.md,
    },
    groupSection: {
      gap: spacing.xs,
    },
    groupLabel: {
      color: colors.accent,
      marginTop: 6,
      fontSize: 14,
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
      minHeight: 44,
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
