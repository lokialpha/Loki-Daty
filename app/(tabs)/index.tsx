import { useCallback, useState } from 'react';

import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

import { Page } from '../../src/components/page';
import { HOME_BUCKETS } from '../../src/constants/home';
import { isReleasedSQLiteHandleError } from '../../src/db/errors';
import { EventAvatar } from '../../src/features/events/components/event-avatar';
import { GreetingBox } from '../../src/features/events/components/greeting-box';
import {
  NextEventSpotlightCard,
  type SpotlightStat,
} from '../../src/features/events/components/next-event-spotlight-card';
import {
  getHomeSections,
  refreshNotificationPermissionStatus,
  type HomeSection,
} from '../../src/features/events/data/service';
import type { EventListItem, EventType, HomeBucket } from '../../src/features/events/domain/types';
import { createOfflineGreetingDraft } from '../../src/features/events/lib/greetings';
import { formatDisplayDate } from '../../src/lib/dates/date-only';
import { useTheme } from '../../src/theme/provider';
import { radius, spacing, type ThemeColors } from '../../src/theme/tokens';

const HOME_PREVIEW_LIMIT = 2;

type BucketSummary = {
  key: HomeBucket;
  label: string;
  description: string;
  count: number;
};

export default function HomeScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [sections, setSections] = useState<HomeSection[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function load() {
        try {
          setLoading(true);
          await refreshNotificationPermissionStatus(db);
          const nextSections = await getHomeSections(db);
          if (active) {
            setSections(nextSections);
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

  const allItems = sections.flatMap((section) => section.items);
  const totalEvents = allItems.length;
  const remindersEnabledCount = allItems.filter((item) => item.remindersEnabled).length;
  const todayCount = sections.find((section) => section.key === 'today')?.items.length ?? 0;
  const thisWeekCount = sections.find((section) => section.key === 'this_week')?.items.length ?? 0;
  const dueSoonCount = todayCount + thisWeekCount;
  const nextItem = allItems[0] ?? null;
  const visibleSections = sections.filter((section) => section.items.length > 0);
  const bucketSummaries: BucketSummary[] = HOME_BUCKETS.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    description: bucket.description,
    count: sections.find((section) => section.key === bucket.key)?.items.length ?? 0,
  }));
  const greetingDraft = createOfflineGreetingDraft(nextItem ?? null);
  const stats: SpotlightStat[] = [
    { label: 'Saved', value: String(totalEvents) },
    { label: 'Reminders', value: String(remindersEnabledCount) },
    { label: 'Due Soon', value: String(dueSoonCount) },
  ];

  return (
    <Page
      title="Loki - Daty"
      subtitle="Offline-first tracker for birthdays, anniversaries, and important dates."
      safeAreaEdges={['left', 'right']}
      showHero={false}
    >
      <NextEventSpotlightCard
        item={nextItem}
        loading={loading}
        onAddEvent={() => {
          router.push('/events/new');
        }}
        onSeeAll={() => {
          router.push('/events');
        }}
        onViewDetails={() => {
          if (!nextItem) {
            return;
          }

          router.push(`/events/${nextItem.id}`);
        }}
        stats={stats}
      />

      <GreetingBox
        description={
          nextItem
            ? `Using ${nextItem.title} and its saved milestone data from this device.`
            : 'Using the built-in generic template until you save an event.'
        }
        message={greetingDraft.message}
        title={nextItem ? 'Suggested Greeting For Next Up' : 'Suggested Greeting Template'}
      />

      {loading ? (
        <View style={styles.loadingState}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.loadingText}>Loading your dashboard...</Text>
        </View>
      ) : null}

      {!loading && totalEvents > 0 ? (
        <>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>Bucket Snapshot</Text>
            <Text style={styles.sectionDescription}>
              Counts stay visible here so the rest of the home page can stay compact.
            </Text>
          </View>

          <View style={styles.bucketGrid}>
            {bucketSummaries.map((bucket) => (
              <View
                key={bucket.key}
                style={[
                  styles.bucketCard,
                  { backgroundColor: getBucketBackgroundColor(bucket.key, colors) },
                ]}
              >
                <Text style={styles.bucketCount}>{bucket.count}</Text>
                <Text style={styles.bucketLabel}>{bucket.label}</Text>
                <Text
                  ellipsizeMode="tail"
                  numberOfLines={3}
                  style={styles.bucketDescription}
                >
                  {bucket.description}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>Coming Up</Text>
            <Text style={styles.sectionDescription}>
              Short previews from each active bucket. Use the Events tab for the full list.
            </Text>
          </View>

          <View style={styles.sectionList}>
            {visibleSections.map((section) => {
              const bucketMeta = HOME_BUCKETS.find((bucket) => bucket.key === section.key);
              if (!bucketMeta) {
                return null;
              }

              const previewItems = section.items.slice(0, HOME_PREVIEW_LIMIT);
              const hiddenCount = Math.max(0, section.items.length - previewItems.length);

              return (
                <View key={section.key} style={styles.previewCard}>
                  <View style={styles.previewHeader}>
                    <View>
                      <Text style={styles.previewEyebrow}>{bucketMeta.label}</Text>
                      <Text style={styles.previewTitle}>
                        {section.items.length} event{section.items.length === 1 ? '' : 's'}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.previewBadge,
                        { backgroundColor: getBucketBackgroundColor(section.key, colors) },
                      ]}
                    >
                      <Text style={styles.previewBadgeText}>{bucketMeta.label}</Text>
                    </View>
                  </View>

                  <Text style={styles.previewDescription}>{bucketMeta.description}</Text>

                  <View style={styles.previewItems}>
                    {previewItems.map((item) => (
                      <Pressable
                        key={item.id}
                        onPress={() => {
                          router.push(`/events/${item.id}`);
                        }}
                        style={styles.previewRow}
                      >
                        <View style={styles.previewRowCopy}>
                          <EventAvatar imageUri={item.profileImageUri} label={item.title} size={40} />
                          <View style={styles.previewRowText}>
                            <Text style={styles.previewRowTitle}>{item.title}</Text>
                            <Text style={styles.previewRowMeta}>
                              {formatEventType(item.type)} •{' '}
                              {formatDisplayDate(item.computed.nextOccurrenceDate)} •{' '}
                              {getEventSummaryLabel(item)}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.previewCountdownPill}>
                          <Text style={styles.previewCountdownText}>
                            {formatCountdownLabel(item.computed.daysUntil)}
                          </Text>
                        </View>
                      </Pressable>
                    ))}
                  </View>

                  {hiddenCount > 0 ? (
                    <Text style={styles.moreText}>
                      +{hiddenCount} more saved in this bucket. Open All Events to browse the rest.
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        </>
      ) : null}
    </Page>
  );
}

function formatCountdownLabel(daysUntil: number) {
  if (daysUntil === 0) {
    return 'Today';
  }

  return `${daysUntil} day${daysUntil === 1 ? '' : 's'}`;
}

function formatEventType(type: EventType) {
  if (type === 'birthday') {
    return 'Birthday';
  }

  if (type === 'anniversary') {
    return 'Anniversary';
  }

  return 'Custom';
}

function getEventSummaryLabel(item: EventListItem) {
  if (item.type === 'birthday' && item.computed.turningAge !== null) {
    return `Turning ${item.computed.turningAge}`;
  }

  if (item.type === 'anniversary' && item.computed.anniversaryYearCount !== null) {
    return `${item.computed.anniversaryYearCount} year milestone`;
  }

  if (item.type === 'anniversary' && item.computed.anniversaryMonthCount !== null) {
    return `${item.computed.anniversaryMonthCount} month milestone`;
  }

  return item.recurrence === 'monthly' ? 'Monthly repeat' : 'Yearly repeat';
}

function getBucketBackgroundColor(bucket: HomeBucket, colors: ThemeColors) {
  if (bucket === 'today') {
    return colors.birthdaySoft;
  }

  if (bucket === 'this_week') {
    return colors.warningSoft;
  }

  if (bucket === 'this_month') {
    return colors.customSoft;
  }

  return colors.anniversarySoft;
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    loadingState: {
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.lg,
    },
    loadingText: {
      color: colors.textMuted,
      fontSize: 14,
    },
    sectionHeader: {
      gap: spacing.xs,
      marginBottom: spacing.sm,
      marginTop: spacing.sm,
    },
    sectionLabel: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.9,
      textTransform: 'uppercase',
    },
    sectionDescription: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
    bucketGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginBottom: spacing.md,
    },
    bucketCard: {
      borderRadius: radius.lg,
      flexGrow: 1,
      flexShrink: 1,
      height: 148,
      minWidth: '47%',
      overflow: 'hidden',
      padding: spacing.md,
    },
    bucketCount: {
      color: colors.textPrimary,
      fontSize: 28,
      fontWeight: '800',
    },
    bucketLabel: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '700',
      marginTop: spacing.xs,
    },
    bucketDescription: {
      color: colors.textSecondary,
      flexShrink: 1,
      fontSize: 13,
      lineHeight: 18,
      marginTop: spacing.xs,
    },
    sectionList: {
      gap: spacing.md,
    },
    previewCard: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.lg,
      borderWidth: 1,
      padding: spacing.lg,
    },
    previewHeader: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    previewEyebrow: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.8,
      textTransform: 'uppercase',
    },
    previewTitle: {
      color: colors.textPrimary,
      fontSize: 20,
      fontWeight: '700',
      marginTop: 2,
    },
    previewBadge: {
      borderRadius: 999,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },
    previewBadgeText: {
      color: colors.textPrimary,
      fontSize: 12,
      fontWeight: '700',
    },
    previewDescription: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
      marginTop: spacing.sm,
    },
    previewItems: {
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    previewRow: {
      alignItems: 'center',
      backgroundColor: colors.background,
      borderRadius: radius.md,
      flexDirection: 'row',
      gap: spacing.sm,
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    previewRowCopy: {
      alignItems: 'center',
      flex: 1,
      flexDirection: 'row',
      gap: spacing.sm,
    },
    previewRowText: {
      flex: 1,
      gap: 2,
    },
    previewRowTitle: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '700',
    },
    previewRowMeta: {
      color: colors.textSecondary,
      fontSize: 13,
      lineHeight: 18,
    },
    previewCountdownPill: {
      backgroundColor: colors.countdownSoft,
      borderRadius: 999,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },
    previewCountdownText: {
      color: colors.countdownText,
      fontSize: 12,
      fontWeight: '700',
    },
    moreText: {
      color: colors.textMuted,
      fontSize: 13,
      lineHeight: 18,
      marginTop: spacing.md,
    },
  });
}
