import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState, type Ref } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { eventLabel, localDay } from '../../../i18n/format';
import { useLanguage } from '../../../i18n/provider';
import { localDateFromDateOnly } from '../../../lib/dates/date-only';
import { useTheme } from '../../../theme/provider';
import type { EventType } from '../domain/types';

import { CardExportActions, type ExportAction } from './card-export-actions';

type Print = {
  name: [string, string];
  art: number;
  paper: string;
  ink: string;
  accent: string;
  layout: 'portrait' | 'night' | 'ticket';
};

const collections: Record<EventType, [Print, Print, Print]> = {
  birthday: [
    { name: ['Wish', 'ဆုတောင်း'], art: require('../../../../assets/studio/cake.svg'),
      paper: '#FFE6E7', ink: '#531331', accent: '#B32350', layout: 'portrait' },
    { name: ['Party', 'ပါတီ'], art: require('../../../../assets/studio/balloons.svg'),
      paper: '#261C48', ink: '#FFF7E4', accent: '#FFD764', layout: 'night' },
    { name: ['Surprise', 'လက်ဆောင်'], art: require('../../../../assets/studio/gift.svg'),
      paper: '#FFF1CF', ink: '#124B4A', accent: '#A43327', layout: 'ticket' },
  ],
  anniversary: [
    { name: ['Love letter', 'ချစ်စာ'], art: require('../../../../assets/studio/letter.svg'),
      paper: '#FFEAE2', ink: '#601C36', accent: '#A92B48', layout: 'portrait' },
    { name: ['Moonlight', 'လရောင်'], art: require('../../../../assets/studio/moon.svg'),
      paper: '#301B37', ink: '#FFF4E8', accent: '#FFB5B7', layout: 'night' },
    { name: ['Forever', 'ထာဝရ'], art: require('../../../../assets/studio/rings.svg'),
      paper: '#381324', ink: '#FFF3D5', accent: '#FFCC84', layout: 'ticket' },
  ],
  custom: [
    { name: ['Summit', 'တောင်ထိပ်'], art: require('../../../../assets/studio/summit.svg'),
      paper: '#E3F4DF', ink: '#143F38', accent: '#126752', layout: 'portrait' },
    { name: ['Orbit', 'ပတ်လမ်း'], art: require('../../../../assets/studio/planet.svg'),
      paper: '#102D2B', ink: '#F2F8E9', accent: '#DDF397', layout: 'night' },
    { name: ['Sunrise', 'နေထွက်'], art: require('../../../../assets/studio/sunrise.svg'),
      paper: '#FFF1D8', ink: '#203F4A', accent: '#A43B25', layout: 'ticket' },
  ],
};

type Props = {
  type: EventType;
  title: string;
  date: string;
  days: number;
  celebration: string | null;
  preview: Ref<View>;
  busy: boolean;
  onExport: (action: ExportAction) => void;
};

export function CountdownStudio({ type, title, date, days, celebration, preview, busy, onExport }: Props) {
  const { t, language } = useLanguage();
  const { colors } = useTheme();
  const [selected, setSelected] = useState(0);
  const [displayed, setDisplayed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const prints = collections[type];
  const print = prints[selected];
  const { paper, ink, accent, layout } = print;
  const isNight = layout === 'night';
  const isTicket = layout === 'ticket';
  const centered = !isNight;
  const romantic = type === 'anniversary' && language === 'en';
  const dayLabel = days === 0 ? celebration ?? t('Today', 'ယနေ့') :
    t(days === 1 ? 'day to go' : 'days to go', 'ရက် လိုသေးသည်');
  const dateLabel = localDay(localDateFromDateOnly(date), language);
  const edition = (
    <Text style={[styles.edition, { color: accent }, centered && styles.center]}>
      {eventLabel(type, language).toUpperCase()}
    </Text>
  );
  const name = (
    <Text style={[styles.name, { color: ink }, centered && styles.center, romantic && styles.script,
      title.length > 32 && { fontSize: 21 }]}>{title}</Text>
  );
  const art = (
    <Image key={selected + ':' + attempt} source={print.art} contentFit="contain" transition={0}
      onDisplay={() => setDisplayed(true)} onError={() => setFailed(true)}
      style={isNight ? styles.sideArt : styles.art} />
  );
  const counter = (
    <View style={[styles.counter, !isNight && styles.centerRow, isNight && styles.vertical]}>
      {days > 0 && <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit
        style={[styles.number, { color: accent }, days > 999 && { fontSize: 40 }]}>{days}</Text>}
      <Text style={[styles.unit, { color: ink }, days === 0 && { fontSize: 18 }]}>{dayLabel}</Text>
    </View>
  );
  return (
    <>
      <View style={styles.row}>
        <Text style={[styles.heading, { color: colors.textPrimary }]}>{t('Choose a design', 'ကတ်ပုံစံ ရွေးပါ')}</Text>
        <Text style={[styles.index, { color: colors.textMuted }]}>0{selected + 1} / 03</Text>
      </View>
      <View style={styles.choices} accessibilityRole="radiogroup">
        {prints.map((item, index) => {
          const active = index === selected;
          return (
            <Pressable key={item.layout} disabled={busy} accessibilityRole="radio" accessibilityState={{ checked: active }}
              accessibilityLabel={t(...item.name)} onPress={() => {
                if (active) return;
                setDisplayed(false);
                setFailed(false);
                setSelected(index);
              }} style={({ pressed }) => [styles.option, { borderColor: active ? colors.accent : 'transparent', opacity: pressed ? 0.7 : 1 }]}>
              <View style={[styles.swatch, { backgroundColor: item.paper }]}>
                <Image source={item.art} contentFit="contain" style={{ width: '100%', height: 46 }} />
                <Text style={[styles.optionLabel, { color: item.ink }]}>{t(...item.name)}</Text>
                {active && <View style={[styles.check, { backgroundColor: colors.accent }]}>
                  <Ionicons name="checkmark" size={13} color={colors.accentText} />
                </View>}
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.frame}>
        <View ref={preview} collapsable={false} style={[styles.card, { backgroundColor: paper }]}>
          {isNight ? <>
            <View style={styles.nightOrbits}>
              {[0, 19, 38].map((offset) => <View key={offset}
                style={[styles.ring, { top: offset, right: offset, borderColor: accent }]} />)}
            </View>
            {edition}
            <View style={styles.midnight}>{counter}{art}</View>
            {name}
            <Text style={[styles.date, { color: accent }]}>{dateLabel}</Text>
          </> : isTicket ? <>
            {edition}
            {name}
            {art}
            <View style={styles.tear}>
              <View style={[styles.dash, { borderColor: accent }]} />
              <Text style={[styles.date, { color: ink }]}>{dateLabel}</Text>
              <View style={[styles.dash, { borderColor: accent }]} />
            </View>
            {counter}
          </> : <>
            <View pointerEvents="none" style={[styles.inset, { borderColor: accent }]} />
            {edition}
            {art}
            {name}
            {counter}
            <Text style={[styles.date, styles.center, { color: ink }]}>{dateLabel}</Text>
          </>}
          <Text style={[styles.signature, { color: accent }, centered && styles.center]}>LOKI · DATY</Text>
        </View>
      </View>
      {Platform.OS !== 'web' && (failed ? <Pressable accessibilityRole="button" style={styles.action} onPress={() => {
        setFailed(false);
        setAttempt((value) => value + 1);
      }}>
        <Text style={{ color: colors.danger }}>{t('Artwork unavailable. Tap to retry.', 'ကတ်ပုံ ဖွင့်မရပါ။ ထပ်စမ်းပါ။')}</Text>
      </Pressable> : (
        <CardExportActions busy={busy} ready={displayed} onExport={onExport} />
      ))}
      <Text style={{ color: colors.textSecondary, lineHeight: 22, textAlign: 'center', fontSize: 13 }}>
        {t('Only this card is shared. Photos, notes and reminders stay private.',
          'ကတ်ပုံကိုသာ မျှဝေပါမယ်။ ဓာတ်ပုံ၊ မှတ်စုနဲ့ သတိပေးချက်တွေ မပါပါဘူး။')}
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heading: { flex: 1, fontSize: 22, fontWeight: '800' },
  index: { fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  choices: { flexDirection: 'row', gap: 6 },
  option: { flex: 1, borderRadius: 20, borderWidth: 2, padding: 3 },
  swatch: { flex: 1, borderRadius: 15, padding: 5, paddingBottom: 8, alignItems: 'center', gap: 4 },
  optionLabel: { textAlign: 'center', fontWeight: '700', fontSize: 12 },
  check: { position: 'absolute', right: 4, top: 4, width: 19, height: 19, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  frame: { borderRadius: 26, overflow: 'hidden' },
  card: { overflow: 'hidden', padding: 24, gap: 9, justifyContent: 'center', minHeight: 368 },
  inset: { position: 'absolute', top: 10, right: 10, bottom: 10, left: 10, borderRadius: 18, borderWidth: 1, opacity: 0.28 },
  edition: { fontWeight: '800', fontSize: 13, letterSpacing: 1.3 },
  center: { textAlign: 'center' },
  centerRow: { justifyContent: 'center' },
  art: { width: '100%', height: 128 },
  sideArt: { width: '55%', height: 148 },
  midnight: { flexDirection: 'row', alignItems: 'center', minHeight: 156 },
  nightOrbits: { position: 'absolute', right: -115, top: -120, width: 344, height: 344, opacity: 0.2 },
  ring: { position: 'absolute', width: 300, height: 300, borderRadius: 150, borderWidth: 1 },
  name: { fontSize: 28, fontWeight: '900' },
  script: { fontFamily: 'serif', fontStyle: 'italic', fontWeight: '700' },
  counter: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  vertical: { flex: 1, flexDirection: 'column', alignItems: 'flex-start', gap: 1 },
  number: { maxWidth: '100%', fontSize: 56, fontWeight: '900', includeFontPadding: false, fontVariant: ['tabular-nums'] },
  unit: { fontSize: 16, fontWeight: '700', flexShrink: 1 },
  date: { fontWeight: '600', fontSize: 15, flexShrink: 1 },
  tear: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  dash: { flex: 1, borderWidth: 1, borderStyle: 'dashed', height: 1, opacity: 0.45 },
  signature: { fontSize: 10, letterSpacing: 2.4, fontWeight: '800', marginTop: 10 },
  action: { flexDirection: 'row', gap: 10, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 26, padding: 12 },
});
