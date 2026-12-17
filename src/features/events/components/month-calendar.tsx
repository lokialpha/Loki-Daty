import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { addMonths, getDaysInMonth, startOfMonth } from 'date-fns';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { eventLabel, localDay, monthName } from '../../../i18n/format';
import { useLanguage } from '../../../i18n/provider';
import { monthAgenda } from '../../../lib/dates/calendar';
import { formatDateOnly, localDateFromDateOnly } from '../../../lib/dates/date-only';
import { useTheme } from '../../../theme/provider';
import type { EventListItem, EventType, LeapDayPolicy } from '../domain/types';
import { EventCard } from './event-card';

type Props = { items: EventListItem[]; policy: LeapDayPolicy; today: string };

const sketchArt: Record<EventType, number> = {
  birthday: require('../../../../assets/calendar/birthday.svg'),
  anniversary: require('../../../../assets/calendar/anniversary.svg'),
  custom: require('../../../../assets/calendar/custom.svg'),
};

function EventSketch({ type, color, large = false }: { type: EventType; color: string; large?: boolean }) {
  return <Image source={sketchArt[type]} contentFit="contain" tintColor={color} accessible={false}
    style={large ? styles.largeSketch : styles.smallSketch} />;
}

export function MonthCalendar({ items, policy, today }: Props) {
  const { colors } = useTheme();
  const { language, t } = useLanguage();
  const [selection, setSelection] = useState<string | null>(null);
  const selected = selection ?? today;
  const date = localDateFromDateOnly(selected);
  const month = startOfMonth(date);
  const entries = monthAgenda(items, month, policy);
  const days = getDaysInMonth(month);
  const weekdays = language === 'my'
    ? ['လာ', 'ဂါ', 'ဟူး', 'တေး', 'သော', 'နေ', 'နွေ']
    : ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
  const offset = (month.getDay() + 6) % 7;
  const agenda = entries.get(selected) ?? [];

  function moveMonth(direction: number) {
    const target = addMonths(month, direction);
    if (target.getFullYear() < 100 || target.getFullYear() > 9999) return;
    const first = formatDateOnly(target);
    const earliest = [...monthAgenda(items, target, policy).keys()].sort()[0];
    setSelection(first.slice(0, 7) === today.slice(0, 7) ? null : earliest ?? first);
  }

  return (
    <View style={styles.stack}>
      <View style={[styles.calendar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.header}>
          <Text style={[styles.month, { color: colors.textPrimary }]}>
            {monthName(month, language)} {date.getFullYear()}
          </Text>
          <Pressable accessibilityRole="button" onPress={() => setSelection(null)} style={styles.control}>
            <Text style={[styles.todayPill, { color: colors.textPrimary, backgroundColor: colors.accentSoft }]}>
              {t('Today', 'ယနေ့')}
            </Text>
          </Pressable>
          {[-1, 1].map((step) => (
            <Pressable key={step} onPress={() => moveMonth(step)} style={styles.control}
              accessibilityRole="button" accessibilityLabel={step < 0
                ? t('Previous month', 'ပြီးခဲ့သည့်လ') : t('Next month', 'နောက်လ')}>
              <Ionicons name={step < 0 ? 'chevron-back' : 'chevron-forward'} size={19} color={colors.textPrimary} />
            </Pressable>
          ))}
        </View>
        <View style={styles.week}>
          {weekdays.map((day) => (
            <Text style={[styles.weekday, { color: colors.textMuted }]} key={day}>{day}</Text>
          ))}
        </View>
        {Array.from({ length: Math.ceil((offset + days) / 7) }, (_, row) => (
          <View style={styles.week} key={row}>
            {weekdays.map((day, column) => {
              const number = row * 7 + column - offset + 1;
              if (number < 1 || number > days) return <View key={day} style={styles.cell} />;
              const key = formatDateOnly(new Date(date.getFullYear(), date.getMonth(), number, 12));
              const events = entries.get(key) ?? [];
              const types = [...new Set(events.map((item) => item.type))];
              const single = types.length === 1 ? types[0] : null;
              const active = key === selected;
              return (
                <Pressable accessibilityRole="button" key={day} accessibilityState={{ selected: active }}
                  accessibilityLabel={localDay(localDateFromDateOnly(key), language) + ', ' +
                    t(`${events.length} events`, `မှတ်တမ်း ${events.length} ခု`) +
                    types.map((type) => ', ' + eventLabel(type, language)).join('')}
                  onPress={() => setSelection(key === today ? null : key)} style={styles.cell}>
                  <View style={styles.day}>
                    {single && <EventSketch large type={single} color={colors[single]} />}
                    <View style={[styles.numberBadge, single === 'birthday' && styles.cakeNumber, {
                      backgroundColor: active ? (single ? colors[`${single}Soft`] : types.length ? colors.accentSoft : colors.accent)
                        : key === today ? colors.accentSoft : 'transparent',
                    }]}>
                      <Text style={[styles.number, { color: active && !types.length ? colors.accentText : colors.textPrimary }]}>{number}</Text>
                    </View>
                  </View>
                  {types.length > 1 && <View style={styles.mixed}>
                    {types.map((type) => <EventSketch key={type} type={type} color={colors[type]} />)}
                  </View>}
                </Pressable>
              );
            })}
          </View>
        ))}
        <View style={[styles.legend, { borderTopColor: colors.border }]}>
          {(['birthday', 'anniversary', 'custom'] as const).map((type) => (
            <View key={type} style={styles.key}>
              <EventSketch type={type} color={colors[type]} />
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>{eventLabel(type, language)}</Text>
            </View>
          ))}
        </View>
      </View>
      <View style={styles.header}>
        <Text style={[styles.month, { color: colors.textPrimary }]}>{localDay(date, language, false)} · {agenda.length}</Text>
        <Pressable accessibilityRole="button" style={styles.key}
          onPress={() => router.push({ pathname: '/events/new', params: { date: selected } })}>
          <Ionicons name="add" color={colors.accent} size={20} />
          <Text style={{ color: colors.accent, fontWeight: '700' }}>{t('Add event', 'အသစ်ထည့်ရန်')}</Text>
        </Pressable>
      </View>
      {agenda.length === 0 && (
        <Text style={{ color: colors.textMuted }}>{t('No events on this date.', 'ဒီရက်မှာ မှတ်တမ်း မရှိပါ။')}</Text>
      )}
      {agenda.map((item) => (
        <EventCard key={item.id} item={item} occurrence={selected} onPress={() => router.push(`/events/${item.id}`)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 8 },
  calendar: { borderRadius: 28, borderWidth: 1, padding: 12 },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  month: { fontSize: 19, fontWeight: '800', flex: 1, paddingLeft: 5, paddingRight: 4 },
  todayPill: { fontSize: 12, fontWeight: '700', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 15 },
  control: { minHeight: 44, minWidth: 40, justifyContent: 'center', alignItems: 'center' },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: 7, fontWeight: '600', fontSize: 12 },
  cell: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'flex-start', minHeight: 52 },
  day: { width: '100%', maxWidth: 47, height: 39, alignItems: 'center', justifyContent: 'center' },
  numberBadge: { minWidth: 25, minHeight: 23, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cakeNumber: { transform: [{ translateY: 5 }] },
  number: { fontWeight: '600', fontVariant: ['tabular-nums'] },
  largeSketch: { ...StyleSheet.absoluteFillObject },
  mixed: { width: '100%', maxWidth: 45, flexDirection: 'row', justifyContent: 'center', marginTop: -4 },
  smallSketch: { width: 13, maxWidth: '33%', height: 14 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center', borderTopWidth: 1, marginTop: 9, paddingTop: 12 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 5 },
});
