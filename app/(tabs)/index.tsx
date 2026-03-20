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

type DashboardStat = {
  label: string;
  value: string;
};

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
  const heroTitle = getHeroTitle(totalEvents, todayCount, dueSoonCount);
  const heroDescription =
    totalEvents === 0
      ? 'Track birthdays, anniversaries, and important dates with a home view that stays intentionally brief.'
      : nextItem
        ? `${nextItem.title} is next on ${formatDisplayDate(nextItem.computed.nextOccurrenceDate)}.`
        : 'Your saved dates are organized into short, readable buckets.';
  const greetingDraft = createOfflineGreetingDraft(nextItem ?? null);
  const stats: DashboardStat[] = [
    { label: 'Saved', value: String(totalEvents) },
    { label: 'Reminders', value: String(remindersEnabledCount) },
    { label: 'Due Soon', value: String(dueSoonCount) },
  ];

  return (
    <Page
      title="Loki - Daty"
      subtitle="Offline-first tracker for birthdays, anniversaries, and important dates."
      showHero={false}
    >
      <View style={styles.heroCard}>
        <View style={[styles.heroOrb, styles.heroOrbLarge]} />
        <View style={[styles.heroOrb, styles.heroOrbSmall]} />
        <Text style={styles.heroEyebrow}>Home Overview</Text>
        <Text style={styles.heroTitle}>{heroTitle}</Text>
        <Text style={styles.heroDescription}>{heroDescription}</Text>

        <View style={styles.statsRow}>
          {stats.map((stat) => (
            <View key={stat.label} style={styles.statCard}>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {nextItem ? (
          <Pressable
            onPress={() => {
              router.push(`/events/${nextItem.id}`);
            }}
            style={styles.featuredCard}
          >
            <View style={styles.featuredHeader}>
              <View
                style={[
                  styles.featuredTypePill,
                  { backgroundColor: getTypeBackgroundColor(nextItem.type, colors) },
                ]}
              >
                <Text style={styles.featuredTypeText}>{formatEventType(nextItem.type)}</Text>
              </View>
              <View style={styles.featuredCountdownPill}>
                <Text style={styles.featuredCountdownText}>
                  {formatCountdownLabel(nextItem.computed.daysUntil)}
                </Text>
              </View>
            </View>
            <Text style={styles.featuredMeta}>
              {formatDisplayDate(nextItem.computed.nextOccurrenceDate)}
            </Text>
            <View style={styles.featuredIdentity}>
              <EventAvatar imageUri={nextItem.profileImageUri} label={nextItem.title} size={56} />
              <View style={styles.featuredIdentityCopy}>
                <Text style={styles.featuredTitle}>{nextItem.title}</Text>
                <Text style={styles.featuredMeta}>{getEventSummaryLabel(nextItem)}</Text>
                <Text style={styles.featuredMeta}>
                  {nextItem.remindersEnabled
                    ? `${nextItem.reminderCount} reminder preset${nextItem.reminderCount === 1 ? '' : 's'}`
                    : 'Reminders off'}
                </Text>
              </View>
            </View>
          </Pressable>
        ) : null}

        <View style={styles.heroActions}>
          <Pressable
            onPress={() => {
              router.push('/events/new');
            }}
            style={styles.primaryAction}
          >
            <Text style={styles.primaryActionText}>Add Event</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              router.push('/events');
            }}
            style={styles.secondaryAction}
          >
            <Text style={styles.secondaryActionText}>All Events</Text>
          </Pressable>
        </View>
      </View>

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

      {!loading && totalEvents === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No saved events yet</Text>
          <Text style={styles.emptyDescription}>
            Start with one important date and the home dashboard will begin summarizing what
            matters most.
          </Text>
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
                <Text style={styles.bucketDescription}>{bucket.description}</Text>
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

function getHeroTitle(totalEvents: number, todayCount: number, dueSoonCount: number) {
  if (totalEvents === 0) {
    return 'Build your first timeline';
  }

  if (todayCount > 0) {
    return `${todayCount} event${todayCount === 1 ? '' : 's'} happening today`;
  }

  if (dueSoonCount > 0) {
    return `${dueSoonCount} date${dueSoonCount === 1 ? '' : 's'} coming up soon`;
  }

  return 'Your timeline looks calm';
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

function getTypeBackgroundColor(type: EventType, colors: ThemeColors) {
  if (type === 'birthday') {
    return colors.birthdaySoft;
  }

  if (type === 'anniversary') {
    return colors.anniversarySoft;
  }

  return colors.customSoft;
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
    heroCard: {
      backgroundColor: colors.surfaceAlt,
      borderColor: colors.border,
      borderRadius: radius.xl,
      borderWidth: 1,
      marginBottom: spacing.md,
      overflow: 'hidden',
      padding: spacing.lg,
      position: 'relative',
    },
    heroOrb: {
      borderRadius: 999,
      position: 'absolute',
    },
    heroOrbLarge: {
      backgroundColor: colors.celebrateGold,
      height: 140,
      opacity: 0.18,
      right: -24,
      top: -24,
      width: 140,
    },
    heroOrbSmall: {
      backgroundColor: colors.celebrateTeal,
      bottom: -18,
      height: 86,
      left: -18,
      opacity: 0.18,
      width: 86,
    },
    heroEyebrow: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.9,
      marginBottom: spacing.xs,
      textTransform: 'uppercase',
    },
    heroTitle: {
      color: colors.textPrimary,
      fontSize: 30,
      fontWeight: '800',
      lineHeight: 36,
    },
    heroDescription: {
      color: colors.textSecondary,
      fontSize: 15,
      lineHeight: 22,
      marginTop: spacing.sm,
    },
    statsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.lg,
    },
    statCard: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.md,
      borderWidth: 1,
      flex: 1,
      minWidth: 92,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    statValue: {
      color: colors.textPrimary,
      fontSize: 22,
      fontWeight: '800',
    },
    statLabel: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.6,
      marginTop: 2,
      textTransform: 'uppercase',
    },
    featuredCard: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.lg,
      borderWidth: 1,
      gap: spacing.xs,
      marginTop: spacing.lg,
      padding: spacing.lg,
    },
    featuredHeader: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: spacing.xs,
    },
    featuredTypePill: {
      borderRadius: 999,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },
    featuredTypeText: {
      color: colors.textPrimary,
      fontSize: 12,
      fontWeight: '700',
    },
    featuredCountdownPill: {
      backgroundColor: colors.countdownSoft,
      borderRadius: 999,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },
    featuredCountdownText: {
      color: colors.countdownText,
      fontSize: 12,
      fontWeight: '700',
    },
    featuredTitle: {
      color: colors.textPrimary,
      fontSize: 22,
      fontWeight: '800',
    },
    featuredIdentity: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing.md,
      marginTop: spacing.sm,
    },
    featuredIdentityCopy: {
      flex: 1,
      gap: 2,
    },
    featuredMeta: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
    heroActions: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.lg,
    },
    primaryAction: {
      alignItems: 'center',
      backgroundColor: colors.accent,
      borderRadius: 999,
      flex: 1,
      justifyContent: 'center',
      minHeight: 46,
      paddingHorizontal: spacing.md,
    },
    primaryActionText: {
      color: colors.accentText,
      fontSize: 15,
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
      minHeight: 46,
      paddingHorizontal: spacing.md,
    },
    secondaryActionText: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '700',
    },
    loadingState: {
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.lg,
    },
    loadingText: {
      color: colors.textMuted,
      fontSize: 14,
    },
    emptyCard: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.lg,
      borderWidth: 1,
      gap: spacing.sm,
      padding: spacing.lg,
    },
    emptyTitle: {
      color: colors.textPrimary,
      fontSize: 20,
      fontWeight: '700',
    },
    emptyDescription: {
      color: colors.textSecondary,
      fontSize: 15,
      lineHeight: 22,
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
      minHeight: 130,
      minWidth: '47%',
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
