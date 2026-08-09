import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatDisplayDate } from '../../../lib/dates/date-only';
import { getCounterPresentation } from '../../../lib/dates/event-metrics';
import { useTheme } from '../../../theme/provider';
import { radius, spacing, type ThemeColors } from '../../../theme/tokens';
import type { EventListItem, EventType, Recurrence } from '../domain/types';
import { EventCounterBlock } from './event-counter-block';

export type SpotlightStat = {
  label: string;
  value: string;
};

type NextEventSpotlightCardProps = {
  item: EventListItem | null;
  loading: boolean;
  stats: SpotlightStat[];
  onAddEvent: () => void;
  onSeeAll: () => void;
  onViewDetails: () => void;
};

export function NextEventSpotlightCard({
  item,
  loading,
  stats,
  onAddEvent,
  onSeeAll,
  onViewDetails,
}: NextEventSpotlightCardProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const primaryActionLabel = item ? 'View Details' : 'Add Event';
  const primaryAction = item ? onViewDetails : onAddEvent;
  const originLabel = item ? getCounterPresentation(item, new Date()).originLabel : 'Starts';

  return (
    <View style={styles.card}>
      <View style={[styles.glow, styles.glowWarm]} />
      <View style={[styles.glow, styles.glowAccent]} />

      <Text style={styles.eyebrow}>Next Up</Text>

      {loading ? (
        <View style={styles.content}>
          <Text style={styles.title}>Loading your next event</Text>
          <Text style={styles.countdown}>One moment</Text>
          <Text style={styles.supportingText}>
            Pulling your soonest saved date and reminder details from this device.
          </Text>
        </View>
      ) : item ? (
        <View style={styles.content}>
          <View style={styles.titleBlock}>
            <Text numberOfLines={2} style={styles.title}>
              {item.title}
            </Text>
          </View>

          <View style={styles.metaRow}>
            <View
              style={[
                styles.typeBadge,
                { backgroundColor: getTypeBackgroundColor(item.type, colors) },
              ]}
            >
              <Text style={styles.typeBadgeText}>{formatEventType(item.type)}</Text>
            </View>
            <Text style={styles.metaText} numberOfLines={2}>
              {formatMetaSegment(item.relation, item.recurrence)}
            </Text>
          </View>

          <View style={styles.originRow}>
            <Text style={styles.originLabel}>{originLabel}</Text>
            <Text style={styles.originDate}>{formatDisplayDate(item.anchorDate)}</Text>
          </View>

          <EventCounterBlock event={item} />

          <View style={styles.nextRow}>
            <Text style={styles.nextLabel}>Next</Text>
            <Text style={styles.nextBullet}>·</Text>
            <Text style={styles.nextDate}>
              {formatDisplayDate(item.computed.nextOccurrenceDate)}
            </Text>
            <Text style={styles.nextBullet}>·</Text>
            <Text style={styles.nextCountdown}>
              {formatSpotlightCountdown(item.computed.daysUntil)}
            </Text>
          </View>

          <Text style={styles.supportingText}>{formatReminderInfo(item)}</Text>

          <View style={styles.statRow}>
            {stats.map((stat) => (
              <View key={stat.label} style={styles.statChip}>
                <Text style={styles.statValue}>{stat.value}</Text>
                <Text style={styles.statLabel}>{stat.label}</Text>
              </View>
            ))}
          </View>

          <View style={styles.actionsRow}>
            <Pressable onPress={primaryAction} style={styles.primaryAction}>
              <Text style={styles.primaryActionText}>{primaryActionLabel}</Text>
            </Pressable>
            <Pressable onPress={onSeeAll} style={styles.secondaryAction}>
              <Text style={styles.secondaryActionText}>See All</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.content}>
          <View style={styles.titleBlock}>
            <Text style={styles.title}>No upcoming events yet</Text>
            <Text style={styles.countdown}>Start with one important date</Text>
          </View>

          <Text style={styles.supportingText}>
            Add a birthday, anniversary, or custom event and this spotlight will keep the next one
            easy to scan.
          </Text>

          <View style={styles.statRow}>
            {stats.map((stat) => (
              <View key={stat.label} style={styles.statChip}>
                <Text style={styles.statValue}>{stat.value}</Text>
                <Text style={styles.statLabel}>{stat.label}</Text>
              </View>
            ))}
          </View>

          <View style={styles.actionsRow}>
            <Pressable onPress={primaryAction} style={styles.primaryAction}>
              <Text style={styles.primaryActionText}>{primaryActionLabel}</Text>
            </Pressable>
            <Pressable onPress={onSeeAll} style={styles.secondaryAction}>
              <Text style={styles.secondaryActionText}>See All</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

function formatSpotlightCountdown(daysUntil: number) {
  if (daysUntil === 0) {
    return 'Today';
  }

  if (daysUntil === 1) {
    return 'Tomorrow';
  }

  return `${daysUntil} days left`;
}

function formatMetaSegment(relation: string | null, recurrence: Recurrence) {
  const segments = [relation, formatRecurrence(recurrence)].filter(Boolean) as string[];
  return segments.join(' · ');
}

function formatRecurrence(recurrence: Recurrence) {
  if (recurrence === 'monthly') {
    return 'Monthly';
  }

  return 'Yearly';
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

function formatReminderInfo(item: EventListItem) {
  if (!item.remindersEnabled || item.reminderCount === 0) {
    return 'No reminders set';
  }

  return `${item.reminderCount} reminder${item.reminderCount === 1 ? '' : 's'} set`;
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

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      backgroundColor: colors.surfaceAlt,
      borderColor: colors.border,
      borderRadius: radius.xl,
      borderWidth: 1,
      marginBottom: spacing.md,
      overflow: 'hidden',
      padding: spacing.md,
      position: 'relative',
    },
    glow: {
      borderRadius: 999,
      position: 'absolute',
    },
    glowWarm: {
      backgroundColor: colors.celebrateGold,
      height: 148,
      opacity: 0.22,
      right: -32,
      top: -48,
      width: 148,
    },
    glowAccent: {
      backgroundColor: colors.accentSoft,
      bottom: -30,
      height: 100,
      left: -18,
      opacity: 0.7,
      width: 100,
    },
    eyebrow: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 1.2,
      textTransform: 'uppercase',
    },
    content: {
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    titleBlock: {
      gap: spacing.xs,
    },
    title: {
      color: colors.textPrimary,
      fontSize: 28,
      fontWeight: '800',
      letterSpacing: -0.4,
      lineHeight: 32,
    },
    countdown: {
      color: colors.accent,
      fontSize: 26,
      fontWeight: '800',
      lineHeight: 30,
    },
    metaRow: {
      alignItems: 'center',
      columnGap: spacing.sm,
      flexDirection: 'row',
      flexWrap: 'wrap',
      rowGap: spacing.xs,
    },
    typeBadge: {
      borderRadius: 999,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },
    typeBadgeText: {
      color: colors.textPrimary,
      fontSize: 12,
      fontWeight: '700',
    },
    metaText: {
      color: colors.textSecondary,
      flex: 1,
      fontSize: 14,
      fontWeight: '600',
      lineHeight: 20,
    },
    originRow: {
      gap: 2,
    },
    originLabel: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 0.9,
      textTransform: 'uppercase',
    },
    originDate: {
      color: colors.textSecondary,
      fontSize: 14,
      fontWeight: '600',
      lineHeight: 20,
    },
    nextRow: {
      alignItems: 'center',
      columnGap: spacing.xs,
      flexDirection: 'row',
      flexWrap: 'wrap',
      rowGap: spacing.xs,
    },
    nextLabel: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 0.9,
      textTransform: 'uppercase',
    },
    nextBullet: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '700',
    },
    nextDate: {
      color: colors.textSecondary,
      fontSize: 14,
      fontWeight: '600',
      lineHeight: 20,
    },
    nextCountdown: {
      color: colors.textSecondary,
      fontSize: 14,
      fontWeight: '600',
      lineHeight: 20,
    },
    supportingText: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
    statRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    statChip: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 999,
      borderWidth: 1,
      columnGap: spacing.xs,
      flexDirection: 'row',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    statValue: {
      color: colors.textPrimary,
      fontSize: 14,
      fontWeight: '800',
    },
    statLabel: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '700',
    },
    actionsRow: {
      alignItems: 'center',
      columnGap: spacing.sm,
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginTop: spacing.xs,
      rowGap: spacing.xs,
    },
    primaryAction: {
      alignItems: 'center',
      backgroundColor: colors.accent,
      borderRadius: 999,
      justifyContent: 'center',
      minHeight: 48,
      minWidth: 160,
      paddingHorizontal: spacing.lg,
    },
    primaryActionText: {
      color: colors.accentText,
      fontSize: 15,
      fontWeight: '800',
    },
    secondaryAction: {
      justifyContent: 'center',
      minHeight: 44,
      paddingHorizontal: spacing.xs,
    },
    secondaryActionText: {
      color: colors.accent,
      fontSize: 14,
      fontWeight: '700',
    },
  });
}
