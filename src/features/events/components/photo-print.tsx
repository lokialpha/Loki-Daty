import { Ionicons } from '@expo/vector-icons';
import type { Ref } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { eventLabel, localDay } from '../../../i18n/format';
import { useLanguage } from '../../../i18n/provider';
import { localDateFromDateOnly } from '../../../lib/dates/date-only';
import type { EventType } from '../domain/types';
import type { Frame, Photo, Slot, Layout } from '../lib/card-studio';
import { CroppedImage } from './photo-crop';

export type Lettering = 'bold' | 'serif' | 'mono';
export type Palette = { paper: string; ink: string; accent: string; glow: string };
type Design = { name: [string, string]; layout: Layout };

export const designs: Record<EventType, Design[]> = {
  anniversary: [
    { name: ['Polaroid Love', 'အချစ်ဓာတ်ပုံ'], layout: 'framed' },
    { name: ['Cinematic Love', 'ရုပ်ရှင်ဆန်ဆန်'], layout: 'cover' },
    { name: ['Our Memories', 'တို့အမှတ်တရ'], layout: 'collage' },
  ],
  birthday: [
    { name: ['Birthday Pop', 'မွေးနေ့ပွဲ'], layout: 'framed' },
    { name: ['Magazine', 'မဂ္ဂဇင်း'], layout: 'cover' },
    { name: ['Birthday Film', 'ဖလင်ပုံ'], layout: 'collage' },
  ],
  custom: [
    { name: ['Postcard', 'ပို့စကတ်'], layout: 'framed' },
    { name: ['Spotlight', 'မီးမောင်း'], layout: 'cover' },
    { name: ['Triptych', 'သုံးပုံတွဲ'], layout: 'collage' },
  ],
};

export const palettes: Record<EventType, Palette> = {
  birthday: { paper: '#FFF0CD', ink: '#3F1741', accent: '#AE2850', glow: '#FFB0B9' },
  anniversary: { paper: '#FFE6E1', ink: '#531F32', accent: '#972449', glow: '#FFBDB1' },
  custom: { paper: '#E4F2D9', ink: '#153A35', accent: '#14665A', glow: '#DDF397' },
};

type Props = {
  preview?: Ref<View>;
  frame: Frame;
  slots: Slot[];
  type: EventType;
  layout: Layout;
  photos: (Photo | null)[];
  palette: Palette;
  font: Lettering;
  title: string;
  date: string;
  days: number;
  celebration: string | null;
  caption: string;
  logo: boolean;
  onPress: (index: number) => void;
  onReady: (index: number, success: boolean) => void;
};

export function PhotoPrint({ preview, frame, slots, type, layout, photos, palette, font, title, date,
  days, celebration, caption, logo, onPress, onReady }: Props) {
  const { t, language } = useLanguage();
  const u = frame.width / 360;
  const cover = layout === 'cover';
  const film = type === 'birthday' && layout === 'collage';
  const pop = type === 'birthday' && layout === 'framed';
  const love = type === 'anniversary';
  const ink = cover ? '#FFFDF7' : palette.ink;
  const accent = cover ? palette.glow : palette.accent;
  const center = !cover || love;
  const align = center ? 'center' : 'left';
  const text = { color: ink, textAlign: align, fontSize: 13 * u } as const;
  const unit = days === 0 ? celebration ?? t('Today', 'ယနေ့') : t(days === 1 ? 'day left' : 'days left', 'ရက်လို');
  const style = font === 'serif' ? { fontFamily: 'serif', fontStyle: 'italic' as const }
    : font === 'mono' ? { fontFamily: 'monospace' } : { fontFamily: 'sans-serif' };
  const first = slots[0];

  return (
    <View ref={preview} collapsable={false} style={[frame, styles.print, { backgroundColor: cover ? '#21332E' : palette.paper }]}>
      {film && <View style={[styles.film, { top: 42 * u, height: first.height + 24 * u }]}>
        {[0, 1].map((row) => <View style={styles.holes} key={row}>
          {Array.from({ length: 18 }, (_, i) => <View key={i} style={{ width: 8 * u, height: 4 * u, backgroundColor: palette.paper }} />)}
        </View>)}
      </View>}
      {layout === 'framed' && !pop && <View style={[styles.mount, { top: first.top - 7 * u,
        left: first.left - 7 * u, width: first.width + 14 * u, height: first.height + 19 * u,
        transform: [{ rotate: love ? '-2deg' : '0deg' }] }]} />}
      {pop && [0, 1].map((side) => (
        <View key={side} style={[styles.streamer, { left: side ? '88%' : '5%', top: frame.height * 0.19 }]}>
          {['#F07773', '#128877', '#FFAD36', '#F07773', '#7852A3'].map((color, i) =>
            <View key={i} style={{ backgroundColor: color, width: 6 * u, height: 13 * u, borderRadius: 2,
              transform: [{ translateX: (i % 2 ? -8 : 8) * u }, { rotate: i % 2 ? '30deg' : '-27deg' }] }} />)}
        </View>
      ))}
      {slots.map((slot, i) => {
        const { round, ...box } = slot;
        const photo = photos[i];
        return (
          <Pressable key={i} accessibilityRole="button" accessibilityLabel={t('Photo ', 'ပုံ ') + (i + 1)}
            onPress={() => onPress(i)} style={[styles.slot, box, {
              backgroundColor: cover ? '#254037' : film ? '#393239' : '#FFFFFFAA',
              borderRadius: round ? box.width / 2 : 0,
            }]}>
            {photo ? <CroppedImage photo={photo} onDisplay={() => onReady(i, true)} onError={() => onReady(i, false)} /> :
              <View style={styles.placeholder}>
                <Ionicons name="add-circle-outline" size={32 * u} color={film ? '#FFF' : ink} />
                <Text allowFontScaling={false} style={{ color: film ? '#FFF' : ink, fontSize: 13 * u }}>
                  {t('Photo ', 'ပုံ ') + (i + 1)}
                </Text>
              </View>}
          </Pressable>
        );
      })}
      {cover && <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.shade]} />}
      <View pointerEvents="none" style={[styles.header, { top: 9 * u, left: 20 * u, right: 20 * u }]}>
        <Text allowFontScaling={false} style={[text, { color: accent, fontSize: 12 * u, fontWeight: '900', letterSpacing: u }]}>
          {eventLabel(type, language).toUpperCase()}
        </Text>
        {logo && <Text allowFontScaling={false} style={[text, { fontWeight: '800', fontSize: 10 * u, letterSpacing: 1.6 * u }]}>LOKI · DATY</Text>}
      </View>
      {love && !cover && <View pointerEvents="none" style={[styles.seal, {
        width: 32 * u, height: 32 * u, bottom: 132 * u, backgroundColor: palette.accent }]}>
        <Ionicons name="heart" size={17 * u} color={palette.paper} />
      </View>}
      <View pointerEvents="none" style={[styles.copy, { bottom: 12 * u, height: (cover ? 152 : 118) * u, gap: 4 * u }]}>
        <Text allowFontScaling={false} adjustsFontSizeToFit numberOfLines={2}
          style={[text, style, { fontSize: (cover ? 31 : 23) * u, fontWeight: '900', flexShrink: 1 }]}>
          {title}
        </Text>
        <View style={[styles.timeline, { justifyContent: center ? 'center' : 'flex-start', gap: 6 * u }]}>
          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit
            style={[text, { color: accent, fontSize: 16 * u, fontWeight: '900', flexShrink: 1 }]}>
            {days > 0 ? days + ' ' : ''}{unit}
          </Text>
          <View style={{ backgroundColor: accent, width: 4 * u, height: 4 * u, borderRadius: 3 }} />
          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={[text, { flexShrink: 1, fontWeight: '600' }]}>
            {localDay(localDateFromDateOnly(date), language)}
          </Text>
        </View>
        {caption.length > 0 && <Text allowFontScaling={false} numberOfLines={2} adjustsFontSizeToFit
          style={[text, { fontSize: 13 * u, flexShrink: 1 }]}>{caption}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  print: { overflow: 'hidden' },
  slot: { position: 'absolute', overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  film: { position: 'absolute', left: '3%', right: '3%', backgroundColor: '#201B23', justifyContent: 'space-between' },
  holes: { flexDirection: 'row', justifyContent: 'space-evenly', marginVertical: '1%' },
  mount: { position: 'absolute', backgroundColor: '#FFFEF9', elevation: 0 },
  streamer: { position: 'absolute', gap: 14 },
  placeholder: { alignItems: 'center', gap: 3 },
  shade: { experimental_backgroundImage: 'linear-gradient(180deg, #15121BDD 0%, #15121B11 24%, #15121B22 40%, #15121BEF 77%, #15121B 100%)' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', position: 'absolute' },
  seal: { position: 'absolute', alignSelf: 'center', justifyContent: 'center', alignItems: 'center', borderRadius: 24 },
  copy: { position: 'absolute', left: '5%', right: '5%', justifyContent: 'center' },
  timeline: { flexDirection: 'row', alignItems: 'center' },
});
