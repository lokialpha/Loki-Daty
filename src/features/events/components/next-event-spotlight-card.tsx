import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { countdown, eventLabel, localDay } from '../../../i18n/format';
import { useLanguage } from '../../../i18n/provider';
import { localDateFromDateOnly } from '../../../lib/dates/date-only';
import { useTheme } from '../../../theme/provider';
import type { EventListItem } from '../domain/types';
import { EventAvatar } from './event-avatar';
import { EventSymbol } from './event-symbol';

export function NextEventSpotlightCard({ item, onPress }: { item?: EventListItem; onPress: () => void }) {
  const { colors } = useTheme();
  const { t, language } = useLanguage();
  const type = item?.type ?? 'custom';
  const accent = colors[`${type}Soft`];
  const occurrence = item ? localDateFromDateOnly(item.computed.nextOccurrenceDate) : null;
  const days = item?.computed.daysUntil ?? 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item ? item.title + ', ' + countdown(days, language) : t('Add your first date', 'ပထမဆုံးရက်ကို မှတ်ထားမယ်')}
      onPress={onPress}
      style={({ pressed }) => [
        styles.hero, { opacity: pressed ? 0.86 : 1 },
      ]}>
      <View pointerEvents="none" style={styles.rings} importantForAccessibility="no-hide-descendants">
        <View style={[styles.ring, styles.outerRing]} />
        <View style={[styles.ring, styles.innerRing]} />
        <View style={styles.orbitDot} />
      </View>
      <View style={styles.topRow}>
        {item ? (
          <Text style={[styles.category, { backgroundColor: accent, color: colors[type] }]}>
            {eventLabel(type, language)}
          </Text>
        ) : <EventSymbol type="custom" size={44} />}
        <Ionicons name="arrow-up-outline" color="#DDF397" size={25} style={styles.arrow} />
      </View>
      <View style={styles.mainRow}>
        <View style={styles.copy}>
          {!!item && <Text style={styles.eyebrow}>{t('Up next', 'အနီးဆုံးရက်')}</Text>}
          <Text style={styles.title} numberOfLines={2}>
            {item?.title ?? t('Make time for what matters', 'အမှတ်တရရက်တွေကို မှတ်ထားမယ်')}
          </Text>
          <Text style={styles.date}>
            {occurrence
              ? localDay(occurrence, language)
              : t('Add your first date', 'ပထမဆုံးရက် ထည့်ရန်')}
          </Text>
        </View>
        {!!item && (item.profileImageUri ? (
          <EventAvatar imageUri={item.profileImageUri} label={item.title} size={62} />
        ) : (
          <View style={styles.countdown}>
            <Text style={styles.number}>{days}</Text>
            <Text style={styles.unit}>{t('days', 'ရက်')}</Text>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: { minHeight: 186, backgroundColor: '#142E25', borderRadius: 34, padding: 21, gap: 18, overflow: 'hidden' },
  rings: { position: 'absolute', width: 246, height: 246, right: -74, top: -42 },
  ring: { position: 'absolute', borderColor: '#587461', borderWidth: StyleSheet.hairlineWidth },
  outerRing: { width: 246, height: 246, borderRadius: 123 },
  innerRing: { width: 194, height: 194, borderRadius: 97, left: 26, top: 26 },
  orbitDot: { position: 'absolute', top: 84, left: 15, width: 9, height: 9, borderRadius: 5, backgroundColor: '#DDF397' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  mainRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  copy: { flex: 1, gap: 5 },
  eyebrow: { color: '#B8D2BF', fontSize: 13, fontWeight: '600' },
  category: { borderRadius: 18, paddingHorizontal: 13, paddingVertical: 6, fontSize: 13, fontWeight: '700' },
  arrow: { transform: [{ rotate: '45deg' }] },
  title: { color: '#FFFFFF', fontWeight: '800', fontSize: 29 },
  date: { color: '#DAE7DB', fontSize: 14, fontWeight: '500' },
  countdown: { alignItems: 'center', flexShrink: 0, paddingLeft: 2 },
  number: { color: '#DDF397', fontSize: 38, fontWeight: '800', fontVariant: ['tabular-nums'] },
  unit: { color: '#DDF397', fontSize: 13, fontWeight: '600' },
});
