import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { EventListItem } from '../domain/types';
import { formatDisplayDate } from '../../../lib/dates/date-only';
import { useTheme } from '../../../theme/provider';
import { radius, spacing, type ThemeColors } from '../../../theme/tokens';

type EventCardProps = {
  item: EventListItem;
  onPress?: () => void;
};

export function EventCard({ item, onPress }: EventCardProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const typeStyles =
    item.type === 'birthday'
      ? {
          backgroundColor: colors.birthdaySoft,
        }
      : item.type === 'anniversary'
        ? {
            backgroundColor: colors.anniversarySoft,
          }
        : {
            backgroundColor: colors.customSoft,
          };

  return (
    <Pressable onPress={onPress} style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerBadges}>
          <View style={[styles.typePill, typeStyles]}>
            <Text style={styles.typePillText}>{item.type}</Text>
          </View>
          {item.isArchived ? (
            <View style={styles.archivedPill}>
              <Text style={styles.archivedPillText}>Archived</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.countdownPill}>
          <Text style={styles.countdown}>
            {item.computed.daysUntil === 0 ? 'Today' : `${item.computed.daysUntil} day${item.computed.daysUntil === 1 ? '' : 's'} left`}
          </Text>
        </View>
      </View>
      <Text style={styles.title}>{item.title}</Text>
      <Text style={styles.meta}>Next: {formatDisplayDate(item.computed.nextOccurrenceDate)}</Text>
      <Text style={styles.meta}>
        Repeat: {item.recurrence === 'monthly' ? 'Monthly on this day' : 'Yearly'}
      </Text>
      {item.type === 'birthday' && item.computed.turningAge !== null ? (
        <Text style={styles.meta}>Turning: {item.computed.turningAge}</Text>
      ) : null}
      {item.type === 'anniversary' && item.computed.anniversaryYearCount !== null ? (
        <Text style={styles.meta}>Year count: {item.computed.anniversaryYearCount}</Text>
      ) : null}
      {item.type === 'anniversary' && item.computed.anniversaryMonthCount !== null ? (
        <Text style={styles.meta}>Month count: {item.computed.anniversaryMonthCount}</Text>
      ) : null}
      <Text style={styles.meta}>
        Reminders: {item.remindersEnabled ? `${item.reminderCount} scheduled preset${item.reminderCount === 1 ? '' : 's'}` : 'Off'}
      </Text>
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.lg,
      borderWidth: 1,
      gap: spacing.xs,
      padding: spacing.lg,
    },
    header: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: spacing.xs,
    },
    headerBadges: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    typePill: {
      backgroundColor: colors.accentSoft,
      borderRadius: 999,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },
    typePillText: {
      color: colors.textPrimary,
      fontSize: 12,
      fontWeight: '700',
      textTransform: 'capitalize',
    },
    archivedPill: {
      backgroundColor: colors.surfaceAlt,
      borderColor: colors.border,
      borderRadius: 999,
      borderWidth: 1,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },
    archivedPillText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    countdown: {
      color: colors.countdownText,
      fontSize: 13,
      fontWeight: '700',
    },
    countdownPill: {
      backgroundColor: colors.countdownSoft,
      borderRadius: 999,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },
    title: {
      color: colors.textPrimary,
      fontSize: 18,
      fontWeight: '700',
    },
    meta: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
  });
}
