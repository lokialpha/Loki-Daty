import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View } from 'react-native';

import { Page } from '../../src/components/page';
import { isReleasedSQLiteHandleError } from '../../src/db/errors';
import { EventCard } from '../../src/features/events/components/event-card';
import { GreetingBox } from '../../src/features/events/components/greeting-box';
import { MonthCalendar } from '../../src/features/events/components/month-calendar';
import { NextEventSpotlightCard } from '../../src/features/events/components/next-event-spotlight-card';
import { getHomeSections, getSettingsSnapshot, type HomeSection } from '../../src/features/events/data/service';
import type { LeapDayPolicy } from '../../src/features/events/domain/types';
import { createOfflineGreetingDraft } from '../../src/features/events/lib/greetings';
import { celebrationLabel } from '../../src/features/events/lib/card-studio';
import { localDay } from '../../src/i18n/format';
import { useLanguage } from '../../src/i18n/provider';
import { todayDateOnly } from '../../src/lib/dates/date-only';
import { DEFAULT_LEAP_DAY_POLICY } from '../../src/lib/dates/constants';
import { useTheme } from '../../src/theme/provider';

export default function HomeScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { language, t } = useLanguage();
  const [sections, setSections] = useState<HomeSection[] | null>(null);
  const [today, setToday] = useState(todayDateOnly);
  const [policy, setPolicy] = useState<LeapDayPolicy>(DEFAULT_LEAP_DAY_POLICY);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      let timer: ReturnType<typeof setTimeout>;
      async function load() {
        clearTimeout(timer);
        const now = new Date();
        const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        timer = setTimeout(load, midnight.getTime() - now.getTime() + 100);
        try {
          const [next, settings] = await Promise.all([getHomeSections(db), getSettingsSnapshot(db)]);
          if (!active) return;
          setSections(next);
          setPolicy(settings.leapDayPolicy);
          setToday(todayDateOnly());
          setFailed(false);
        } catch (error) {
          if (active && !isReleasedSQLiteHandleError(error)) setFailed(true);
        }
      }
      void load();
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') void load();
      });
      return () => {
        active = false;
        clearTimeout(timer);
        subscription.remove();
      };
    }, [db, retry])
  );

  const items = sections?.flatMap((section) => section.items) ?? [];
  const next = items[0];
  const celebrations = items.filter((item) => item.computed.nextOccurrenceDate === today && item.computed.daysUntil === 0);
  function openStudio(eventId: string) {
    router.push({ pathname: '/events/[eventId]/share', params: { eventId } });
  }
  const labels = {
    today: t('Today', 'ယနေ့'), this_week: t('Next 7 days', 'လာမည့် ၇ ရက်'),
    this_month: t('Later this month', 'ယခုလအတွင်း'), upcoming: t('Coming up', 'နောက်ရက်များ'),
  };

  return (
    <Page title="Loki · Daty" subtitle="" showHero={false} safeAreaEdges={['top', 'left', 'right']}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.today, { color: colors.textMuted }]}>{localDay(new Date(), language)}</Text>
          <Text style={[styles.brand, { color: colors.textPrimary }]}>Loki<Text style={{ color: colors.birthday }}> · </Text>Daty</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Add event', 'မှတ်တမ်းထည့်ရန်')}
          style={[styles.add, { backgroundColor: colors.accentSoft }]} onPress={() => router.push('/events/new')}>
          <Ionicons name="add" size={26} color={colors.textPrimary} />
        </Pressable>
      </View>
      <View style={styles.shortcuts}>
        <Pressable accessibilityRole="button" onPress={() => router.push('/capsules')}
          style={({ pressed }) => [styles.shortcut, { backgroundColor: '#143F32', opacity: pressed ? 0.75 : 1 }]}>
          <Image source={require('../../assets/studio/capsule.svg')} contentFit="contain" style={styles.art} />
          <Text style={[styles.shortcutTitle, { color: '#F4FFDE' }]}>{t('Time Capsule', 'အမှတ်တရသေတ္တာ')}</Text>
          <Text style={{ color: '#D4E7BC', fontSize: 12 }}>{t('Write to the future ↗', 'အနာဂတ်ဆီ စာရေးရန် ↗')}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => next ? openStudio(next.id) : router.push('/events')}
          style={({ pressed }) => [styles.shortcut, { backgroundColor: '#FFE2D5', opacity: pressed ? 0.75 : 1 }]}>
          <Image source={require('../../assets/studio/letter.svg')} contentFit="contain" style={styles.art} />
          <Text style={[styles.shortcutTitle, { color: '#59263A' }]}>{t('Card Studio', 'ကတ်စတူဒီယို')}</Text>
          <Text style={{ color: '#7B3E45', fontSize: 12 }}>{next
            ? t('Make a card ↗', 'ကတ်ဖန်တီးရန် ↗') : t('Choose an event ↗', 'မှတ်တမ်းရွေးရန် ↗')}</Text>
        </Pressable>
      </View>
      {celebrations.length > 0 && <View style={{ gap: 8 }}>
        <Text style={[styles.heading, { color: colors.textPrimary }]}>{t('Celebrate today', 'ဒီနေ့ ဂုဏ်ပြုရမယ့်ပွဲများ')}</Text>
        {celebrations.map((item) => <Pressable key={item.id} accessibilityRole="button" onPress={() => openStudio(item.id)}
          style={({ pressed }) => [styles.celebrate, {
            backgroundColor: colors[`${item.type}Soft`], opacity: pressed ? 0.75 : 1,
          }]}>
          <Ionicons name={item.type === 'birthday' ? 'gift' : item.type === 'anniversary' ? 'heart' : 'sparkles'}
            color={colors[item.type]} size={25} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ color: colors[item.type], fontWeight: '800' }}>{celebrationLabel(item.computed, item.type, language)}</Text>
            <Text style={{ color: colors.textPrimary, fontSize: 17, fontWeight: '800' }}>{item.title}</Text>
            <Text style={{ color: colors.textSecondary }}>{t('Open Celebration Card', 'ဂုဏ်ပြုကတ် ဖွင့်ရန်')}</Text>
          </View>
          <Ionicons name="arrow-forward" color={colors[item.type]} size={19} />
        </Pressable>)}
      </View>}
      {failed ? (
        <Pressable onPress={() => setRetry((value) => value + 1)}>
          <Text style={{ color: colors.danger }}>{t('Could not load events. Tap to retry.', 'ဖွင့်မရပါ။ ထပ်စမ်းရန် နှိပ်ပါ။')}</Text>
        </Pressable>
      ) : !sections ? <ActivityIndicator color={colors.accent} /> : (
        <>
          <NextEventSpotlightCard item={next} onPress={() => router.push(next ? `/events/${next.id}` : '/events/new')} />
          <MonthCalendar items={items} today={today} policy={policy} />
          {next && (
            <>
              <View style={styles.row}>
                <Text style={[styles.heading, { color: colors.textPrimary }]}>
                  {t('Your dates', 'မှတ်တမ်းများ')} · {items.length}
                </Text>
                <Pressable hitSlop={10} onPress={() => router.push('/events')}>
                  <Text style={{ color: colors.accent, fontWeight: '700' }}>{t('See all', 'အားလုံးကြည့်ရန်')}</Text>
                </Pressable>
              </View>
              {sections.filter((section) => section.items.length).map((section) => (
                <View key={section.key} style={{ gap: 8 }}>
                  <Text style={{ color: colors.textSecondary, fontWeight: '700' }}>
                    {labels[section.key]} · {section.items.length}
                  </Text>
                  {section.items.slice(0, 2).map((item) =>
                    <EventCard item={item} key={item.id} onPress={() => router.push(`/events/${item.id}`)} />
                  )}
                </View>
              ))}
              <GreetingBox title={t('A greeting for', 'ဆုတောင်းစာ') + ' ' + next.title}
                message={createOfflineGreetingDraft(next, language).message} />
            </>
          )}
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  today: { fontSize: 13, fontWeight: '600', marginBottom: 3 },
  brand: { fontWeight: '900', fontSize: 36, letterSpacing: -1.3 },
  add: { height: 50, width: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 25 },
  heading: { flex: 1, fontWeight: '800', fontSize: 21 },
  shortcuts: { flexDirection: 'row', gap: 10 },
  shortcut: { flex: 1, minWidth: 0, borderRadius: 22, padding: 12, gap: 5 },
  shortcutTitle: { fontSize: 16, fontWeight: '900' },
  art: { width: '100%', height: 62 },
  celebrate: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18 },
});
