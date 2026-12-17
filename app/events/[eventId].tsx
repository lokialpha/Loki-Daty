import { useLanguage } from '../../src/i18n/provider';
import { useCallback, useEffect, useState } from 'react';

import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Page } from '../../src/components/page';
import { SectionCard } from '../../src/components/section-card';
import { FeatureLink } from '../../src/features/capsules/design';
import { isReleasedSQLiteHandleError } from '../../src/db/errors';
import { EventAvatar } from '../../src/features/events/components/event-avatar';
import { GreetingBox } from '../../src/features/events/components/greeting-box';
import {
  archiveEvent,
  deleteEvent,
  getEventDetail,
  restoreEvent,
} from '../../src/features/events/data/service';
import type { EventDetailRecord } from '../../src/features/events/domain/types';
import { createOfflineGreetingDraft } from '../../src/features/events/lib/greetings';
import { countdown, dayOffset, eventLabel, localDay } from '../../src/i18n/format';
import { localDateFromDateOnly } from '../../src/lib/dates/date-only';
import { getPendingRemindersAsync } from '../../src/lib/notifications/service';
import { EventSymbol } from '../../src/features/events/components/event-symbol';
import { subscribeRuntimeSync } from '../../src/features/app/runtime-sync';
import { subscribeNotificationHistory } from '../../src/features/notifications/data/service';
import {
  type DurationCountMode,
  formatDurationBreakdownByMode,
  getDurationBreakdownFromAnchor,
} from '../../src/lib/dates/event-metrics';
import { useTheme } from '../../src/theme/provider';
import { spacing, type ThemeColors } from '../../src/theme/tokens';

export default function EventDetailScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { t, language } = useLanguage();
  const styles = createStyles(colors);
  const { eventId } = useLocalSearchParams<{ eventId?: string | string[] }>();
  const resolvedEventId = Array.isArray(eventId) ? eventId[0] : eventId;
  const [pending, setPending] = useState<Map<string, Date> | null>(null);
  const [detail, setDetail] = useState<EventDetailRecord | null>(null);
  const [durationMode, setDurationMode] = useState<DurationCountMode>('yearly');
  const [loading, setLoading] = useState(true);
  const [processingAction, setProcessingAction] = useState<null | 'archive' | 'restore' | 'delete'>(null);

  useFocusEffect(
    useCallback(() => {
      if (!resolvedEventId) {
        setLoading(false);
        return;
      }

      const nextEventId = resolvedEventId;
      let active = true;
      let loadId = 0;

      async function load() {
        const id = ++loadId;
        try {
          const nextDetail = await getEventDetail(db, nextEventId);
          const schedule = nextDetail?.remindersEnabled && !nextDetail.event.isArchived
            ? await getPendingRemindersAsync(nextEventId)
            : null;
          if (active && id === loadId) {
            setPending(schedule);
            setDetail(nextDetail);
            setLoading(false);
          }
        } catch (error) {
          if (!isReleasedSQLiteHandleError(error)) {
            console.error(error);
          }

          if (active && id === loadId) {
            setLoading(false);
          }
        }
      }

      setLoading(true);
      void load();
      const unsubscribe = subscribeNotificationHistory(() => { void load(); });
      const unsubscribeSync = subscribeRuntimeSync(() => { void load(); });
      return () => {
        unsubscribe();
        unsubscribeSync();
        active = false;
      };
    }, [db, resolvedEventId])
  );

  useEffect(() => {
    if (!detail) {
      return;
    }

    setDurationMode(detail.event.recurrence === 'monthly' ? 'monthly' : 'yearly');
  }, [detail?.event.recurrence]);

  async function confirmDelete() {
    if (!resolvedEventId) {
      return;
    }

    Alert.alert(t("Delete event", "မှတ်တမ်းဖျက်ရန်"), t("This will remove the event and cancel any scheduled local reminders.", "မှတ်တမ်းနဲ့ သတိပေးချိန်အားလုံးကို ဖျက်မှာ သေချာပါသလား။"), [
      {
        text: t("Cancel", "မလုပ်တော့ပါ"),
        style: 'cancel',
      },
      {
        text: t("Delete", "ဖျက်မည်"),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setProcessingAction('delete');
            try {
              await deleteEvent(db, resolvedEventId);
              router.replace('/events');
            } finally {
              setProcessingAction(null);
            }
          })();
        },
      },
    ]);
  }

  function confirmArchive() {
    if (!resolvedEventId) {
      return;
    }

    Alert.alert(
      t("Archive event", "သီးသန့်သိမ်းရန်"),
      t("This removes the event from Home and the active list, and pauses its local reminder schedules until you restore it.", "ပင်မစာမျက်နှာမှာ မပြတော့ဘဲ ပြန်ဖွင့်တဲ့အထိ သတိပေးချက်တွေ ရပ်ထားပါမယ်။"),
      [
        {
          text: t("Cancel", "မလုပ်တော့ပါ"),
          style: 'cancel',
        },
        {
          text: t("Archive", "သိမ်းမည်"),
          onPress: () => {
            void (async () => {
              setProcessingAction('archive');
              try {
                const archived = await archiveEvent(db, resolvedEventId);
                if (!archived) {
                  return;
                }

                Alert.alert(
                  t("Event archived", "သီးသန့်သိမ်းပြီးပါပြီ"),
                  t("Open the Archived view in All Events whenever you want to restore it.", "မှတ်တမ်းထဲက သီးသန့်သိမ်းထားတာတွေကို ပြန်ဖွင့်နိုင်ပါတယ်။")
                );
                router.replace('/events');
              } finally {
                setProcessingAction(null);
              }
            })();
          },
        },
      ]
    );
  }

  function confirmRestore() {
    if (!resolvedEventId) {
      return;
    }

    Alert.alert(
      t("Restore event", "ပြန်ဖွင့်ရန်"),
      t("This returns the event to your active list and attempts to reschedule any saved reminder presets.", "မှတ်တမ်းကို ပြန်ဖွင့်ပြီး သိမ်းထားတဲ့ သတိပေးချိန်တွေ ပြန်စီစဉ်ပါမယ်။"),
      [
        {
          text: t("Cancel", "မလုပ်တော့ပါ"),
          style: 'cancel',
        },
        {
          text: t("Restore", "ပြန်ဖွင့်မည်"),
          onPress: () => {
            void (async () => {
              setProcessingAction('restore');
              try {
                const result = await restoreEvent(db, resolvedEventId);
                if (!result) {
                  return;
                }

                if (detail?.remindersEnabled && result.permissionStatus !== 'granted') {
                  Alert.alert(
                    t("Reminders not scheduled", "သတိပေးချိန် မသတ်မှတ်နိုင်ပါ"),
                    t("The event was restored, but notification permission is not granted. Your reminder presets are still saved.", "မှတ်တမ်းကို ပြန်ဖွင့်ပြီးပါပြီ။ အသိပေးခွင့်လိုပါတယ်။ သတိပေးချိန်တွေ သိမ်းထားပါတယ်။")
                  );
                }

                router.replace('/events');
              } finally {
                setProcessingAction(null);
              }
            })();
          },
        },
      ]
    );
  }

  if (loading) {
    return (
      <Page title={t("Event Details", "အသေးစိတ်")} subtitle={t("Loading your date…", "မှတ်တမ်းကို ဖွင့်နေသည်…")}>
        <SectionCard
          eyebrow={t("Loading", "ဖွင့်နေသည်")}
          title={t("Fetching event", "မှတ်တမ်းကို ရှာနေသည်")}
          description={t("The event details and reminder presets are loading.", "မှတ်တမ်းနဲ့ သတိပေးချိန်တွေ ဖွင့်နေပါတယ်။")}
        />
      </Page>
    );
  }

  if (!resolvedEventId || !detail) {
    return (
      <Page title={t("Event Details", "အသေးစိတ်")} subtitle={t("The requested event could not be found.", "မှတ်တမ်းရှာမတွေ့ပါ။")}>
        <SectionCard
          eyebrow={t("Missing", "မရှိပါ")}
          title={t("Event not found", "မှတ်တမ်းရှာမတွေ့ပါ")}
          description={t("This record may have been deleted or the route parameter is invalid.", "ဒီမှတ်တမ်းကို ဖျက်ပြီးသား ဖြစ်နိုင်ပါတယ်။")}
        />
      </Page>
    );
  }

  const anchorDuration = getDurationBreakdownFromAnchor(detail.event.anchorDate);
  const duration = formatDurationBreakdownByMode(detail.event.anchorDate, durationMode, new Date(), language);
  const anchorDurationLabel = anchorDuration.isFuture
    ? t(`Starts in ${duration}`, `စတင်ရန် ${duration} လိုသည်`)
    : t(`Elapsed: ${duration}`, `ကြာချိန် ${duration}`);
  const actionBusy = processingAction !== null;
  const displayDate = (value: string) => localDay(localDateFromDateOnly(value), language);
  const nextOccurrenceLabel = displayDate(detail.computed.nextOccurrenceDate);
  const countdownLabel = countdown(detail.computed.daysUntil, language);
  const recurrenceLabel = detail.event.recurrence === 'monthly' ? t('Monthly', 'လစဉ်') : t('Yearly', 'နှစ်စဉ်');
  const heroMetaLabel = [detail.event.relation, recurrenceLabel].filter(Boolean).join(' · ');
  const { turningAge, anniversaryMonthCount, anniversaryYearCount } = detail.computed;
  const heroSummary = turningAge
    ? t(`Turns ${turningAge}`, `အသက် ${turningAge} နှစ် ပြည့်မည်`)
    : anniversaryMonthCount
      ? t(`${anniversaryMonthCount} months`, `${anniversaryMonthCount} လပြည့်`)
      : anniversaryYearCount
        ? t(`${anniversaryYearCount} years`, `${anniversaryYearCount} နှစ်ပြည့်`)
        : null;
  const detailsRows = [
    { label: t('Start date', 'စတင်ရက်'), value: displayDate(detail.event.anchorDate) },
    { label: t('Last occurrence', 'ပြီးခဲ့သည့်ရက်'), value: detail.computed.previousOccurrenceDate
      ? displayDate(detail.computed.previousOccurrenceDate) : t('None yet', 'မရှိသေးပါ') },
  ];
  const greetingDraft = createOfflineGreetingDraft({ ...detail.event, computed: detail.computed }, language);
  const scheduledTimes = detail.reminders.map((reminder) =>
    reminder.notificationId ? pending?.get(reminder.notificationId) : undefined);
  const nextReminder = scheduledTimes.filter((time): time is Date => Boolean(time))
    .sort((a, b) => a.getTime() - b.getTime())[0];
  const reminderTime = (time: Date) => localDay(time, language) + ' · ' +
    String(time.getHours()).padStart(2, '0') + ':' + String(time.getMinutes()).padStart(2, '0');
  const status = !pending
    ? t('Schedule unavailable', 'သတိပေးချိန်ကို မစစ်နိုင်ပါ')
    : t('Not scheduled. Check Settings.', 'မစီစဉ်ရသေးပါ။ ဆက်တင်တွင် စစ်ပါ။');

  return (
    <Page title={detail.event.title} subtitle="" showHero={false}>
      <View style={styles.heroCard}>
        <View style={[styles.heroMedia, { backgroundColor: colors[`${detail.event.type}Soft`] }]}>
          <View style={styles.heroHeaderRow}>
            <View style={styles.heroBadgeRow}>
              <View style={styles.heroBadge}>
                <Text style={styles.heroBadgeText}>{eventLabel(detail.event.type, language)}</Text>
              </View>
              {detail.event.isArchived ? (
                <View style={styles.heroArchivedBadge}>
                  <Text style={styles.heroArchivedBadgeText}>{t("Archived", "သီးသန့်သိမ်းထားသည်")}</Text>
                </View>
              ) : null}
            </View>
            {!detail.event.isArchived ? (
              <Pressable
                disabled={actionBusy}
                onPress={() => {
                  router.push(`/events/${resolvedEventId}/edit`);
                }}
                style={[styles.heroEditAction, actionBusy ? styles.actionDisabled : null]}
              >
                <Text style={styles.heroEditActionText}>{t("Edit", "ပြင်ရန်")}</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.heroIdentityRow}>
            {detail.event.profileImageUri
              ? <EventAvatar imageUri={detail.event.profileImageUri} label={detail.event.title} size={64} />
              : <EventSymbol type={detail.event.type} size={64} />}
            <View style={styles.heroCopy}>
              <Text style={styles.heroTitle}>{detail.event.title}</Text>
              <Text style={styles.heroSubtitle}>{heroMetaLabel}</Text>
              {heroSummary && <Text style={styles.heroSummary}>{heroSummary}</Text>}
            </View>
          </View>

          <View style={styles.heroStatRow}>
            <View style={styles.heroStatCard}>
              <Text style={styles.heroStatLabel}>{t("Next", "လာမည့်ရက်")}</Text>
              <Text style={styles.heroStatValue}>{nextOccurrenceLabel}</Text>
            </View>
            <View style={[styles.heroStatCard, styles.heroStatCardHighlight]}>
              <Text style={styles.heroStatLabel}>{t("Countdown", "ကျန်ချိန်")}</Text>
              <Text style={styles.heroStatValue}>{countdownLabel}</Text>
            </View>
          </View>
        </View>
      </View>

      <FeatureLink icon={detail.computed.daysUntil === 0 ? 'sparkles-outline' : 'share-social-outline'}
        title={detail.computed.daysUntil === 0 ? t('Celebration Card', 'ဂုဏ်ပြုကတ်') : t('Share Countdown Card', 'ရက်တွက်ကတ် မျှဝေရန်')}
        subtitle={t('Card Studio · Save or share', 'ကတ်စတူဒီယို · သိမ်းရန်၊ မျှဝေရန်')}
        onPress={() => router.push({ pathname: '/events/[eventId]/share', params: { eventId: resolvedEventId } })} />

      {detail.event.isArchived ? (
        <View style={styles.noticeCard}>
          <Text style={styles.noticeTitle}>{t("Archived", "သီးသန့်သိမ်းထားသည်")}</Text>
          <Text style={styles.noticeText}>
            {t("Archived events stay out of Home and the active list until you restore them.", "ပြန်မဖွင့်မချင်း ပင်မစာမျက်နှာမှာ ပေါ်မှာမဟုတ်ပါ။")}
          </Text>
        </View>
      ) : null}

      {detail.remindersEnabled && !detail.event.isArchived && (
        <View style={[styles.panel, { backgroundColor: colors.accentSoft }]}>
          <Text style={styles.panelEyebrow}>{t('Next reminder', 'နောက်သတိပေးချိန်')}</Text>
          <Text style={styles.panelTitle}>{nextReminder ? reminderTime(nextReminder) : status}</Text>
        </View>
      )}

      <View style={styles.panel}>
        <Text style={styles.panelEyebrow}>{t("Timeline", "အချိန်ကာလ")}</Text>
        <Text style={styles.panelTitle}>{t("Time from start date", "စတင်ရက်မှ ရေတွက်ရန်")}</Text>
        <Text style={styles.panelDescription}>
          {anchorDurationLabel}
        </Text>
        <View style={styles.modeRow}>
          {COUNT_MODE_OPTIONS.map((option) => (
            <Pressable
              key={option.key}
              onPress={() => {
                setDurationMode(option.key);
              }}
              style={[
                styles.modeButton,
                durationMode === option.key ? styles.modeButtonActive : styles.modeButtonIdle,
              ]}
            >
              <Text
                style={[
                  styles.modeButtonText,
                  durationMode === option.key
                    ? styles.modeButtonTextActive
                    : styles.modeButtonTextIdle,
                ]}
              >
                {language === 'my' ? option.my : option.label}
              </Text>
            </Pressable>
          ))}
        </View>
        {detail.computed.previousOccurrenceDate && (
          <Text style={styles.supportingText}>
            {t(`Days since last occurrence: ${detail.computed.daysSinceLastOccurrence}`,
              `ပြီးခဲ့သည့်ရက်မှ ${detail.computed.daysSinceLastOccurrence} ရက်ကြာပါပြီ`)}
          </Text>
        )}
      </View>

      <View style={styles.panel}>
        <Text style={styles.panelEyebrow}>{t("Details", "အသေးစိတ်")}</Text>
        <View style={styles.summaryList}>
          {detailsRows.map((row) => (
            <View key={row.label} style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{row.label}</Text>
              <Text style={styles.summaryValue}>{row.value}</Text>
            </View>
          ))}
        </View>
        <View style={styles.noteCard}>
          <Text style={styles.noteLabel}>{t("Notes", "မှတ်စု")}</Text>
          <Text style={styles.noteText}>{detail.event.notes || t("No notes saved for this event.", "မှတ်စုမရှိပါ။")}</Text>
        </View>
      </View>

      <View style={styles.panel}>
        <Text style={styles.panelEyebrow}>{t("Reminders", "သတိပေးချက်များ")}</Text>
        <Text style={styles.panelTitle}>
          {detail.remindersEnabled ? t("Saved reminder presets", "သိမ်းထားသော သတိပေးချိန်များ") : t("Reminders off", "သတိပေးချက် ပိတ်ထားသည်")}
        </Text>
        <Text style={styles.panelDescription}>
          {detail.event.isArchived
            ? t("Reminder presets stay attached while archived, but local schedules pause until you restore the event.", "မှတ်တမ်းပြန်ဖွင့်မှ သတိပေးချက်တွေ ပြန်ရပါမယ်။")
            : t("Times are shown in your local time zone.", "ဖုန်းရဲ့ ဒေသစံတော်ချိန်နဲ့ ပြထားပါတယ်။")}
        </Text>
        {detail.remindersEnabled ? (
          <View style={styles.reminderList}>
            {detail.reminders.map((reminder, index) => (
              <View key={reminder.id} style={styles.reminderRow}>
                <View style={styles.reminderRowCopy}>
                  <Text style={styles.reminderRowTitle}>
                    {dayOffset(reminder.daysBefore, language)}
                  </Text>
                  <Text style={styles.reminderRowSubtitle}>
                    {detail.event.isArchived ? t('Paused', 'ခေတ္တရပ်ထားသည်')
                      : scheduledTimes[index] ? reminderTime(scheduledTimes[index]) : status}
                  </Text>
                </View>
                <Text style={styles.reminderRowValue}>{reminder.timeLocal}</Text>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>
              {detail.event.isArchived
                ? t("No reminder presets were saved before this event was archived.", "သတိပေးချိန် မသတ်မှတ်ထားပါ။")
                : t("No local reminder presets are scheduled for this event.", "ဒီမှတ်တမ်းအတွက် သတိပေးချိန် မရှိပါ။")}
            </Text>
          </View>
        )}
      </View>

      <GreetingBox
        message={greetingDraft.message}
        title={t("Suggested Greeting", "ဆုတောင်းစာ")}
      />

      <View style={styles.actionStack}>
        <Pressable
          disabled={actionBusy}
          onPress={detail.event.isArchived ? confirmRestore : confirmArchive}
          style={[
            detail.event.isArchived ? styles.primaryAction : styles.secondaryAction,
            actionBusy ? styles.actionDisabled : null,
          ]}
        >
          <Text
            style={
              detail.event.isArchived
                ? styles.primaryActionText
                : styles.secondaryActionText
            }
          >
            {processingAction === 'archive'
              ? t("Archiving...", "သိမ်းနေသည်…")
              : processingAction === 'restore'
                ? t("Restoring...", "ပြန်ဖွင့်နေသည်…")
                : detail.event.isArchived
                  ? t("Restore Event", "ပြန်ဖွင့်ရန်")
                  : t("Archive Event", "သီးသန့်သိမ်းရန်")}
          </Text>
        </Pressable>

        <Pressable
          disabled={actionBusy}
          onPress={confirmDelete}
          style={[styles.deleteAction, actionBusy ? styles.actionDisabled : null]}
        >
          <Text style={styles.deleteActionText}>
            {processingAction === 'delete' ? t("Deleting...", "ဖျက်နေသည်…") : t("Delete Permanently", "အပြီးဖျက်ရန်")}
          </Text>
        </Pressable>
      </View>
    </Page>
  );
}

const COUNT_MODE_OPTIONS = [
  { key: 'yearly', label: 'Years', my: 'နှစ်' },
  { key: 'monthly', label: 'Months', my: 'လ' },
  { key: 'daily', label: 'Days', my: 'ရက်' },
] as const;

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    heroCard: {
      overflow: 'hidden',
    },
    heroMedia: {
      backgroundColor: colors.surfaceAlt,
      borderColor: colors.border,
      borderRadius: 28,
      borderWidth: 1,
      minHeight: 228,
      padding: spacing.lg,
    },
    heroHeaderRow: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    heroBadgeRow: {
      flexShrink: 1,
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    heroBadge: {
      backgroundColor: colors.accentSoft,
      borderRadius: 999,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },
    heroBadgeText: {
      color: colors.textPrimary,
      fontSize: 12,
      fontWeight: '700',
    },
    heroArchivedBadge: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 999,
      borderWidth: 1,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },
    heroArchivedBadgeText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    heroEditAction: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 999,
      borderWidth: 1,
      justifyContent: 'center',
      minHeight: 34,
      minWidth: 74,
      paddingHorizontal: spacing.md,
    },
    heroEditActionText: {
      color: colors.textPrimary,
      fontSize: 13,
      fontWeight: '700',
    },
    heroIdentityRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing.md,
      marginTop: spacing.xl,
    },
    heroCopy: {
      flex: 1,
      gap: spacing.xs,
    },
    heroTitle: {
      color: colors.textPrimary,
      fontSize: 28,
      fontWeight: '800',
      lineHeight: 34,
    },
    heroSubtitle: {
      color: colors.textSecondary,
      fontSize: 15,
      lineHeight: 22,
    },
    heroSummary: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '600',
      lineHeight: 22,
    },
    heroStatRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.lg,
    },
    heroStatCard: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 18,
      borderWidth: 1,
      flexBasis: 120,
      flexGrow: 1,
      gap: 4,
      padding: spacing.md,
    },
    heroStatCardHighlight: {
      backgroundColor: colors.countdownSoft,
      borderColor: colors.countdownSoft,
    },
    heroStatLabel: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    heroStatValue: {
      color: colors.textPrimary,
      fontSize: 16,
      fontWeight: '700',
      lineHeight: 22,
    },
    noticeCard: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 18,
      borderWidth: 1,
      gap: spacing.xs,
      padding: spacing.md,
    },
    noticeTitle: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '700',
    },
    noticeText: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
    panel: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 20,
      borderWidth: 1,
      gap: spacing.sm,
      padding: spacing.lg,
    },
    panelEyebrow: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.8,
      textTransform: 'uppercase',
    },
    panelTitle: {
      color: colors.textPrimary,
      fontSize: 18,
      fontWeight: '700',
    },
    panelDescription: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
    summaryList: {
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    summaryRow: {
      alignItems: 'flex-start',
      flexDirection: 'row',
      gap: spacing.md,
      justifyContent: 'space-between',
    },
    summaryLabel: {
      color: colors.textMuted,
      flex: 1,
      fontSize: 13,
      fontWeight: '600',
      lineHeight: 18,
    },
    summaryValue: {
      color: colors.textPrimary,
      flex: 1,
      flexShrink: 1,
      fontSize: 14,
      fontWeight: '700',
      lineHeight: 20,
      textAlign: 'right',
    },
    noteCard: {
      backgroundColor: colors.surfaceAlt,
      borderRadius: 16,
      gap: spacing.xs,
      marginTop: spacing.xs,
      padding: spacing.md,
    },
    noteLabel: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    noteText: {
      color: colors.textPrimary,
      fontSize: 14,
      lineHeight: 20,
    },
    reminderList: {
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    reminderRow: {
      alignItems: 'center',
      backgroundColor: colors.surfaceAlt,
      borderRadius: 16,
      flexDirection: 'row',
      gap: spacing.md,
      justifyContent: 'space-between',
      padding: spacing.md,
    },
    reminderRowCopy: {
      flex: 1,
      gap: 2,
    },
    reminderRowTitle: {
      color: colors.textPrimary,
      fontSize: 14,
      fontWeight: '700',
    },
    reminderRowSubtitle: {
      color: colors.textSecondary,
      fontSize: 13,
    },
    reminderRowValue: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '800',
    },
    emptyState: {
      backgroundColor: colors.surfaceAlt,
      borderRadius: 16,
      marginTop: spacing.xs,
      padding: spacing.md,
    },
    emptyStateText: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
    actionStack: {
      gap: spacing.md,
    },
    modeRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    modeButton: {
      alignItems: 'center',
      borderRadius: 999,
      flex: 1,
      justifyContent: 'center',
      minHeight: 42,
      paddingHorizontal: spacing.sm,
    },
    modeButtonActive: {
      backgroundColor: colors.accent,
    },
    modeButtonIdle: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.border,
      borderWidth: 1,
    },
    modeButtonText: {
      fontSize: 14,
      fontWeight: '700',
    },
    modeButtonTextActive: {
      color: colors.accentText,
    },
    modeButtonTextIdle: {
      color: colors.textPrimary,
    },
    supportingText: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
      marginTop: spacing.sm,
    },
    primaryAction: {
      alignItems: 'center',
      backgroundColor: colors.accent,
      borderRadius: 999,
      justifyContent: 'center',
      minHeight: 52,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    primaryActionText: {
      color: colors.accentText,
      fontSize: 16,
      fontWeight: '700',
    },
    secondaryAction: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 999,
      borderWidth: 1,
      justifyContent: 'center',
      minHeight: 52,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    secondaryActionText: {
      color: colors.textPrimary,
      fontSize: 16,
      fontWeight: '700',
    },
    deleteAction: {
      alignItems: 'center',
      backgroundColor: colors.dangerSoft,
      borderRadius: 999,
      justifyContent: 'center',
      minHeight: 52,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    deleteActionText: {
      color: colors.danger,
      fontSize: 16,
      fontWeight: '700',
    },
    actionDisabled: {
      opacity: 0.6,
    },
  });
}
