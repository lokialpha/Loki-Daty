import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { EventListItem } from '../domain/types';
import { formatDisplayDate } from '../../../lib/dates/date-only';
import { useTheme } from '../../../theme/provider';
import { radius, spacing, type ThemeColors } from '../../../theme/tokens';
import { EventAvatar } from './event-avatar';

type EventCardProps = {
  item: EventListItem;
  onPress?: () => void;
};

export function EventCard({ item, onPress }: EventCardProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const typeStyles =
    item.type === 'birthday'
      ? styles.typePillBirthday
      : item.type === 'anniversary'
        ? styles.typePillAnniversary
        : styles.typePillCustom;
  const detailLabel =
    item.type === 'birthday' && item.computed.turningAge !== null
      ? `Turning ${item.computed.turningAge}`
      : item.type === 'anniversary' && item.computed.anniversaryYearCount !== null
        ? `${item.computed.anniversaryYearCount} year${item.computed.anniversaryYearCount === 1 ? '' : 's'}`
        : item.recurrence === 'monthly'
          ? 'Monthly repeat'
          : 'Yearly repeat';

  return (
    <Pressable onPress={onPress} style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.identityRow}>
          <EventAvatar imageUri={item.profileImageUri} label={item.title} size={48} />
          <View style={styles.copy}>
            <Text numberOfLines={1} style={styles.title}>
              {item.title}
            </Text>
            <Text numberOfLines={1} style={styles.subtitle}>
              {item.relation ? `${item.relation} • ` : ''}
              {formatDisplayDate(item.computed.nextOccurrenceDate)}
            </Text>
          </View>
        </View>

        <View style={styles.countdownBadge}>
          <Text style={styles.countdownText}>
            {item.computed.daysUntil === 0
              ? 'Today'
              : `${item.computed.daysUntil}d`}
          </Text>
        </View>
      </View>

      <View style={styles.footerRow}>
        <View style={[styles.typePill, typeStyles]}>
          <Text style={styles.typePillText}>{formatEventTypeLabel(item.type)}</Text>
        </View>
        <Text style={styles.detailText}>{detailLabel}</Text>
        {item.remindersEnabled ? (
          <Text style={styles.reminderText}>
            {item.reminderCount} reminder{item.reminderCount === 1 ? '' : 's'}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

function formatEventTypeLabel(type: EventListItem['type']) {
  if (type === 'birthday') {
    return 'Birthday';
  }

  if (type === 'anniversary') {
    return 'Anniversary';
  }

  return 'Custom';
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.lg,
      borderWidth: 1,
      gap: spacing.md,
      padding: spacing.md,
    },
    topRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing.sm,
      justifyContent: 'space-between',
    },
    identityRow: {
      alignItems: 'center',
      flex: 1,
      flexDirection: 'row',
      gap: spacing.sm,
      minWidth: 0,
    },
    copy: {
      flex: 1,
      gap: 2,
      minWidth: 0,
    },
    title: {
      color: colors.textPrimary,
      fontSize: 17,
      fontWeight: '700',
    },
    subtitle: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
    countdownBadge: {
      backgroundColor: colors.countdownSoft,
      borderRadius: 999,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },
    countdownText: {
      color: colors.countdownText,
      fontSize: 13,
      fontWeight: '700',
    },
    footerRow: {
      alignItems: 'center',
      columnGap: spacing.sm,
      flexDirection: 'row',
      flexWrap: 'wrap',
      rowGap: spacing.xs,
    },
    typePill: {
      borderRadius: 999,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },
    typePillBirthday: {
      backgroundColor: colors.birthdaySoft,
    },
    typePillAnniversary: {
      backgroundColor: colors.anniversarySoft,
    },
    typePillCustom: {
      backgroundColor: colors.customSoft,
    },
    typePillText: {
      color: colors.textPrimary,
      fontSize: 12,
      fontWeight: '700',
    },
    detailText: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: '600',
    },
    reminderText: {
      color: colors.textMuted,
      fontSize: 13,
      fontWeight: '600',
    },
  });
}
