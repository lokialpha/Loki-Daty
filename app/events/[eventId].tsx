import { useCallback, useEffect, useState } from 'react';

import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Page } from '../../src/components/page';
import { SectionCard } from '../../src/components/section-card';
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
import { EventCounterBlock } from '../../src/features/events/components/event-counter-block';
import { createOfflineGreetingDraft } from '../../src/features/events/lib/greetings';
import { formatDisplayDate } from '../../src/lib/dates/date-only';
import { getCounterPresentation } from '../../src/lib/dates/event-metrics';
import { useTheme } from '../../src/theme/provider';
import { spacing, type ThemeColors } from '../../src/theme/tokens';

export default function EventDetailScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { eventId } = useLocalSearchParams<{ eventId?: string | string[] }>();
  const resolvedEventId = Array.isArray(eventId) ? eventId[0] : eventId;
  const [detail, setDetail] = useState<EventDetailRecord | null>(null);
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

      async function load() {
        try {
          setLoading(true);
          const nextDetail = await getEventDetail(db, nextEventId);
          if (active) {
            setDetail(nextDetail);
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
    }, [db, resolvedEventId])
  );

  async function performDelete() {
    if (!resolvedEventId) {
      return;
    }

    setProcessingAction('delete');
    try {
      await deleteEvent(db, resolvedEventId);
      router.replace('/events');
    } catch (error) {
      console.error(error);
      Alert.alert('Unable to delete event', 'An unexpected error occurred.');
    } finally {
      setProcessingAction(null);
    }
  }

  async function confirmDelete() {
    if (!resolvedEventId) {
      return;
    }

    if (Platform.OS === 'web') {
      const confirmed = window.confirm('Delete this event and cancel all reminders?');

      if (!confirmed) {
        return;
      }

      await performDelete();
      return;
    }

    Alert.alert('Delete event', 'This will remove the event and cancel any scheduled local reminders.', [
      {
        text: 'Cancel',
        style: 'cancel',
      },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void performDelete();
        },
      },
    ]);
  }

  function confirmArchive() {
    if (!resolvedEventId) {
      return;
    }

    Alert.alert(
      'Archive event',
      'This removes the event from Home and the active list, and pauses its local reminder schedules until you restore it.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Archive',
          onPress: () => {
            void (async () => {
              setProcessingAction('archive');
              try {
                const archived = await archiveEvent(db, resolvedEventId);
                if (!archived) {
                  return;
                }

                Alert.alert(
                  'Event archived',
                  'Open the Archived view in All Events whenever you want to restore it.'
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
      'Restore event',
      'This returns the event to your active list and attempts to reschedule any saved reminder presets.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Restore',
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
                    'Reminders not scheduled',
                    'The event was restored, but notification permission is not granted. Your reminder presets are still saved.'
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
      <Page title="Event Details" subtitle="Loading the saved record from SQLite.">
        <SectionCard
          eyebrow="Loading"
          title="Fetching event"
          description="The event details and reminder presets are loading."
        />
      </Page>
    );
  }

  if (!resolvedEventId || !detail) {
    return (
      <Page title="Event Details" subtitle="The requested event could not be found.">
        <SectionCard
          eyebrow="Missing"
          title="Event not found"
          description="This record may have been deleted or the route parameter is invalid."
        />
      </Page>
    );
  }

  const actionBusy = processingAction !== null;
  const nextOccurrenceLabel = formatDisplayDate(detail.computed.nextOccurrenceDate);
  const countdownLabel = getCountdownLabel(detail.computed.daysUntil);
  const recurrenceLabel =
    detail.event.recurrence === 'monthly' ? 'Monthly repeat' : 'Yearly repeat';
  const heroMetaLabel = detail.event.relation
    ? `${detail.event.relation} • ${recurrenceLabel}`
    : recurrenceLabel;
  const counterEvent = {
    type: detail.event.type,
    anchorDate: detail.event.anchorDate,
    counterStyle: detail.event.counterStyle,
  };
  const counterOrigin = getCounterPresentation(counterEvent, new Date()).originLabel;
  const overviewRows = [
    {
      label: 'Next milestone',
      value: buildMilestoneLabel(detail),
    },
    {
      label: 'Last occurrence',
      value: detail.computed.previousOccurrenceDate
        ? formatDisplayDate(detail.computed.previousOccurrenceDate)
        : 'Not yet occurred',
    },
    {
      label: 'Reminders',
      value: buildReminderStatusLabel(detail),
    },
  ];
  const detailsRows = [
    ...(detail.event.relation
      ? [{ label: 'Relation', value: detail.event.relation }]
      : []),
    {
      label: 'Anchor date',
      value: formatDisplayDate(detail.event.anchorDate),
    },
    {
      label: 'Repeat',
      value: detail.event.recurrence === 'monthly' ? 'Monthly on this day' : 'Yearly',
    },
  ];
  const greetingDraft = createOfflineGreetingDraft({
    ...detail.event,
    computed: detail.computed,
  });

  return (
    <Page
      title="Event Details"
      subtitle={`${detail.event.title} is stored locally with all milestone values derived on-device.`}
      showHero={false}
    >
      <View style={styles.heroCard}>
        <View style={styles.heroMedia}>
          <View style={styles.heroHeaderRow}>
            <View style={styles.heroBadgeRow}>
              <View style={styles.heroBadge}>
                <Text style={styles.heroBadgeText}>{formatEventTypeLabel(detail.event.type)}</Text>
              </View>
              {detail.event.isArchived ? (
                <View style={styles.heroArchivedBadge}>
                  <Text style={styles.heroArchivedBadgeText}>Archived</Text>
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
                <Text style={styles.heroEditActionText}>Edit</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.heroIdentityRow}>
            <EventAvatar
              imageUri={detail.event.profileImageUri}
              label={detail.event.title}
              size={78}
            />
            <View style={styles.heroCopy}>
              <Text style={styles.heroTitle}>{detail.event.title}</Text>
              <Text style={styles.heroSubtitle}>{heroMetaLabel}</Text>
            </View>
          </View>

          <View style={styles.heroBody}>
            <View style={styles.heroOriginBlock}>
              <Text style={styles.heroOriginLabel}>{counterOrigin}</Text>
              <Text style={styles.heroOriginDate}>
                {formatDisplayDate(detail.event.anchorDate)}
              </Text>
            </View>
            <EventCounterBlock event={counterEvent} />
            <View style={styles.heroNextRow}>
              <Text style={styles.heroNextLabel}>Next</Text>
              <Text style={styles.heroNextValue}>
                {nextOccurrenceLabel} · {countdownLabel}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {detail.event.isArchived ? (
        <View style={styles.noticeCard}>
          <Text style={styles.noticeTitle}>Archived</Text>
          <Text style={styles.noticeText}>
            Archived events stay out of Home and the active list until you restore them.
          </Text>
        </View>
      ) : null}

      <View style={styles.panel}>
        <Text style={styles.panelEyebrow}>Overview</Text>
        <Text style={styles.panelTitle}>At a glance</Text>
        <Text style={styles.panelDescription}>
          The most useful milestone and reminder details without the extra noise.
        </Text>
        <View style={styles.summaryList}>
          {overviewRows.map((row) => (
            <View key={row.label} style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{row.label}</Text>
              <Text style={styles.summaryValue}>{row.value}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.panel}>
        <Text style={styles.panelEyebrow}>Details</Text>
        <Text style={styles.panelTitle}>Saved event data</Text>
        <Text style={styles.panelDescription}>
          The stored fields behind this event and how recurrence is calculated.
        </Text>
        <View style={styles.summaryList}>
          {detailsRows.map((row) => (
            <View key={row.label} style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{row.label}</Text>
              <Text style={styles.summaryValue}>{row.value}</Text>
            </View>
          ))}
        </View>
        <View style={styles.noteCard}>
          <Text style={styles.noteLabel}>Notes</Text>
          <Text style={styles.noteText}>{detail.event.notes || 'No notes saved for this event.'}</Text>
        </View>
      </View>

      <View style={styles.panel}>
        <Text style={styles.panelEyebrow}>Reminders</Text>
        <Text style={styles.panelTitle}>
          {detail.remindersEnabled ? 'Saved reminder presets' : 'Reminders off'}
        </Text>
        <Text style={styles.panelDescription}>
          {detail.event.isArchived
            ? 'Reminder presets stay attached while archived, but local schedules pause until you restore the event.'
            : 'These local reminder presets are attached to this event.'}
        </Text>
        {detail.remindersEnabled ? (
          <View style={styles.reminderList}>
            {detail.reminders.map((reminder) => (
              <View key={reminder.id} style={styles.reminderRow}>
                <View style={styles.reminderRowCopy}>
                  <Text style={styles.reminderRowTitle}>
                    {reminder.daysBefore} day{reminder.daysBefore === 1 ? '' : 's'} before
                  </Text>
                  <Text style={styles.reminderRowSubtitle}>Local reminder preset</Text>
                </View>
                <Text style={styles.reminderRowValue}>{reminder.timeLocal}</Text>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>
              {detail.event.isArchived
                ? 'No reminder presets were saved before this event was archived.'
                : 'No local reminder presets are scheduled for this event.'}
            </Text>
          </View>
        )}
      </View>

      <GreetingBox
        description="Generated fully offline from this saved event and its computed milestone values."
        message={greetingDraft.message}
        title="Suggested Greeting"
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
              ? 'Archiving...'
              : processingAction === 'restore'
                ? 'Restoring...'
                : detail.event.isArchived
                  ? 'Restore Event'
                  : 'Archive Event'}
          </Text>
        </Pressable>

        <Pressable
          disabled={actionBusy}
          onPress={confirmDelete}
          style={[styles.deleteAction, actionBusy ? styles.actionDisabled : null]}
        >
          <Text style={styles.deleteActionText}>
            {processingAction === 'delete' ? 'Deleting...' : 'Delete Permanently'}
          </Text>
        </Pressable>
      </View>
    </Page>
  );
}

function formatEventTypeLabel(type: EventDetailRecord['event']['type']) {
  if (type === 'birthday') {
    return 'Birthday';
  }

  if (type === 'anniversary') {
    return 'Anniversary';
  }

  return 'Custom';
}

function getCountdownLabel(daysUntil: number) {
  return daysUntil === 0 ? 'Today' : `${daysUntil} day${daysUntil === 1 ? '' : 's'} left`;
}

function buildMilestoneLabel(detail: EventDetailRecord) {
  if (detail.event.type === 'birthday' && detail.computed.turningAge !== null) {
    return `Turns ${detail.computed.turningAge}`;
  }

  if (detail.event.type === 'anniversary') {
    if (detail.event.recurrence === 'monthly' && detail.computed.anniversaryMonthCount !== null) {
      return `${detail.computed.anniversaryMonthCount} month${detail.computed.anniversaryMonthCount === 1 ? '' : 's'}`;
    }

    if (detail.computed.anniversaryYearCount !== null) {
      return `${detail.computed.anniversaryYearCount} year${detail.computed.anniversaryYearCount === 1 ? '' : 's'}`;
    }
  }

  return detail.event.recurrence === 'monthly' ? 'Monthly repeat' : 'Yearly repeat';
}

function buildReminderStatusLabel(detail: EventDetailRecord) {
  if (!detail.remindersEnabled) {
    return 'Off';
  }

  return `${detail.reminders.length} preset${detail.reminders.length === 1 ? '' : 's'} saved`;
}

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
    heroBody: {
      gap: spacing.md,
      marginTop: spacing.lg,
    },
    heroOriginBlock: {
      gap: spacing.xs,
    },
    heroOriginLabel: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    heroOriginDate: {
      color: colors.textPrimary,
      fontSize: 20,
      fontWeight: '700',
      lineHeight: 26,
    },
    heroNextRow: {
      alignItems: 'center',
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      rowGap: spacing.xs,
    },
    heroNextLabel: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    heroNextValue: {
      color: colors.textSecondary,
      fontSize: 15,
      fontWeight: '600',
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
