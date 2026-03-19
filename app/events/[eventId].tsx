import { useCallback, useEffect, useState } from 'react';

import { Link, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Page } from '../../src/components/page';
import { SectionCard } from '../../src/components/section-card';
import { isReleasedSQLiteHandleError } from '../../src/db/errors';
import {
  archiveEvent,
  deleteEvent,
  getEventDetail,
  restoreEvent,
} from '../../src/features/events/data/service';
import type { EventDetailRecord } from '../../src/features/events/domain/types';
import { formatDisplayDate } from '../../src/lib/dates/date-only';
import {
  type DurationCountMode,
  formatDurationBreakdownByMode,
  formatDurationBreakdown,
  getDurationBreakdownFromAnchor,
} from '../../src/lib/dates/event-metrics';
import { useTheme } from '../../src/theme/provider';
import { spacing, type ThemeColors } from '../../src/theme/tokens';

export default function EventDetailScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { eventId } = useLocalSearchParams<{ eventId?: string | string[] }>();
  const resolvedEventId = Array.isArray(eventId) ? eventId[0] : eventId;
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

      const eventId = resolvedEventId;
      let active = true;
      async function load() {
        try {
          setLoading(true);
          const nextDetail = await getEventDetail(db, eventId);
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

  useEffect(() => {
    if (!detail) {
      return;
    }

    setDurationMode(detail.event.recurrence === 'monthly' ? 'monthly' : 'yearly');
  }, [detail]);

  async function confirmDelete() {
    if (!resolvedEventId) {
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

  const anniversaryDuration =
    detail.event.type === 'anniversary'
      ? getDurationBreakdownFromAnchor(detail.event.anchorDate)
      : null;
  const anchorDuration = getDurationBreakdownFromAnchor(detail.event.anchorDate);
  const anchorDurationLabel = formatDurationBreakdownByMode(
    detail.event.anchorDate,
    durationMode
  );
  const actionBusy = processingAction !== null;
  const reminderDescription = detail.event.isArchived
    ? detail.remindersEnabled
      ? `This archived event keeps its reminder presets, but no local notifications are scheduled until you restore it.\n${detail.reminders
          .map(
            (reminder) =>
              `${reminder.daysBefore} day${reminder.daysBefore === 1 ? '' : 's'} before at ${reminder.timeLocal}`
          )
          .join('\n')}`
      : 'No reminder presets are saved for this archived event.'
    : detail.remindersEnabled
      ? detail.reminders
          .map(
            (reminder) =>
              `${reminder.daysBefore} day${reminder.daysBefore === 1 ? '' : 's'} before at ${reminder.timeLocal}`
          )
          .join('\n')
      : 'No local reminders are scheduled for this event.';

  return (
    <Page
      title="Event Details"
      subtitle={`${detail.event.title} is stored locally with all milestone values derived on-device.`}
    >
      {detail.event.isArchived ? (
        <SectionCard
          eyebrow="Status"
          title="Archived"
          description="Archived events stay out of Home and the active list until you restore them."
        />
      ) : null}
      <SectionCard
        eyebrow={detail.event.type}
        title="Next occurrence"
        description={`${formatDisplayDate(detail.computed.nextOccurrenceDate)} • ${detail.computed.daysUntil === 0 ? 'Today' : `${detail.computed.daysUntil} day${detail.computed.daysUntil === 1 ? '' : 's'} left`}`}
      />
      <SectionCard
        eyebrow="Count-up"
        title="Count from anchor date"
        description={
          `${anchorDuration.isFuture ? 'Starts in' : 'Elapsed'} ${anchorDurationLabel}.`
        }
      >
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
                {option.label}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.supportingText}>
          {detail.computed.previousOccurrenceDate
            ? `Most recent occurrence: ${detail.computed.daysSinceLastOccurrence} day${detail.computed.daysSinceLastOccurrence === 1 ? '' : 's'} since ${formatDisplayDate(detail.computed.previousOccurrenceDate)}.`
            : 'This event has not happened yet.'}
        </Text>
      </SectionCard>
      {detail.event.type === 'birthday' && detail.computed.turningAge !== null ? (
        <SectionCard
          eyebrow="Birthday"
          title="Age turning"
          description={`${detail.event.title} turns ${detail.computed.turningAge} on the next occurrence.`}
        />
      ) : null}
      {detail.event.type === 'anniversary' && detail.computed.anniversaryYearCount !== null ? (
        <SectionCard
          eyebrow="Anniversary"
          title="Year count"
          description={
            anniversaryDuration
              ? `${anniversaryDuration.isFuture ? 'Starts in' : 'Elapsed'} ${formatDurationBreakdown(anniversaryDuration)}.\nNext milestone: ${detail.event.title} reaches ${detail.computed.anniversaryYearCount} year${detail.computed.anniversaryYearCount === 1 ? '' : 's'} on ${formatDisplayDate(detail.computed.nextOccurrenceDate)}.`
              : `${detail.event.title} reaches ${detail.computed.anniversaryYearCount} year${detail.computed.anniversaryYearCount === 1 ? '' : 's'} on the next occurrence.`
          }
        />
      ) : null}
      {detail.event.type === 'anniversary' && detail.computed.anniversaryMonthCount !== null ? (
        <SectionCard
          eyebrow="Anniversary"
          title="Month count"
          description={`${detail.event.title} reaches ${detail.computed.anniversaryMonthCount} month${detail.computed.anniversaryMonthCount === 1 ? '' : 's'} on ${formatDisplayDate(detail.computed.nextOccurrenceDate)}.`}
        />
      ) : null}
      <SectionCard
        eyebrow="Anchor"
        title="Saved event data"
        description={`Anchor date: ${formatDisplayDate(detail.event.anchorDate)}\nRepeat: ${detail.event.recurrence === 'monthly' ? 'Monthly on this day' : 'Yearly'}${detail.event.notes ? `\nNotes: ${detail.event.notes}` : ''}`}
      />
      <SectionCard
        eyebrow="Reminders"
        title={
          detail.event.isArchived
            ? detail.remindersEnabled
              ? 'Reminder presets saved'
              : 'Reminders disabled'
            : detail.remindersEnabled
              ? 'Reminders enabled'
              : 'Reminders disabled'
        }
        description={reminderDescription}
      />
      <View style={styles.actionStack}>
        <View style={styles.actions}>
          {!detail.event.isArchived ? (
            <Link href={`/events/${resolvedEventId}/edit`} asChild>
              <Pressable
                disabled={actionBusy}
                style={[styles.primaryAction, actionBusy ? styles.actionDisabled : null]}
              >
                <Text style={styles.primaryActionText}>Edit Event</Text>
              </Pressable>
            </Link>
          ) : null}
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
        </View>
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

const COUNT_MODE_OPTIONS: Array<{ key: DurationCountMode; label: string }> = [
  { key: 'yearly', label: 'Yearly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'daily', label: 'Daily' },
];

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    actionStack: {
      gap: spacing.md,
    },
    actions: {
      flexDirection: 'row',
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
      minHeight: 42,
      justifyContent: 'center',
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
      flex: 1,
      justifyContent: 'center',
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
      flex: 1,
      justifyContent: 'center',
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
