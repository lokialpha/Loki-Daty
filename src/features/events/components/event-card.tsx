import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { countdown, eventLabel, localDay } from '../../../i18n/format';
import { useLanguage } from '../../../i18n/provider';
import { localDateFromDateOnly } from '../../../lib/dates/date-only';
import { useTheme } from '../../../theme/provider';
import type { EventListItem } from '../domain/types';
import { EventAvatar } from './event-avatar';
import { EventSymbol } from './event-symbol';

type EventCardProps = {
  item: EventListItem;
  onPress: () => void;
  occurrence?: string;
};

export function EventCard({ item, onPress, occurrence }: EventCardProps) {
  const { colors } = useTheme();
  const { language, t } = useLanguage();
  const { type, computed } = item;
  const ink = colors[type];
  const date = localDay(localDateFromDateOnly(occurrence ?? computed.nextOccurrenceDate), language);
  const milestone = computed.turningAge
    ? t(`Turns ${computed.turningAge}`, `အသက် ${computed.turningAge} နှစ်`)
    : computed.anniversaryYearCount
      ? t(`${computed.anniversaryYearCount} yr`, `${computed.anniversaryYearCount} နှစ်`)
      : item.recurrence === 'monthly' ? t('Monthly', 'လစဉ်') : t('Yearly', 'နှစ်စဉ်');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, { backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1 }]}
    >
      {item.profileImageUri
        ? <EventAvatar imageUri={item.profileImageUri} label={item.title} />
        : <EventSymbol type={type} />}
      <View style={styles.copy}>
        <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={2}>{item.title}</Text>
        <Text style={[styles.meta, { color: ink }]}>
          {eventLabel(type, language)}{item.relation ? ` · ${item.relation}` : ''}
        </Text>
        {!occurrence && <Text style={[styles.meta, { color: colors.textSecondary }]}>{date} · {milestone}</Text>}
      </View>
      <View style={styles.end}>
        {!occurrence && !item.isArchived && (
          <Text style={[styles.time, { backgroundColor: colors[`${type}Soft`], color: ink }]}>
            {countdown(computed.daysUntil, language)}
          </Text>
        )}
        {item.remindersEnabled && !item.isArchived ? (
          <Text style={{ color: colors.textMuted }}>
            <Ionicons name="notifications-outline" size={15} /> {item.reminderCount}
          </Text>
        ) : <Ionicons name="chevron-forward" color={colors.textMuted} size={16} />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 20, gap: 11 },
  copy: { flex: 1, gap: 3 },
  title: { fontSize: 17, fontWeight: '700' },
  meta: { fontSize: 13, fontWeight: '500' },
  end: { alignItems: 'flex-end', maxWidth: '34%', gap: 8 },
  time: { borderRadius: 12, paddingVertical: 5, paddingHorizontal: 9, fontWeight: '700', fontSize: 12 },
});
