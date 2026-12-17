import { useCallback, useRef, useState } from 'react';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { createAlbumAsync, requestPermissionsAsync, saveToLibraryAsync } from 'expo-media-library';
import { Album } from 'expo-media-library/next';
import * as Sharing from 'expo-sharing';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Alert, AppState, PixelRatio, Platform, Pressable, Text, View } from 'react-native';
import { captureRef, releaseCapture } from 'react-native-view-shot';

import { Page } from '../../../src/components/page';
import { CountdownStudio } from '../../../src/features/events/components/countdown-card';
import { PhotoStudio } from '../../../src/features/events/components/photo-studio';
import type { ExportAction } from '../../../src/features/events/components/card-export-actions';
import { celebrationLabel, type Frame } from '../../../src/features/events/lib/card-studio';
import { getEventDetail } from '../../../src/features/events/data/service';
import type { EventDetailRecord } from '../../../src/features/events/domain/types';
import { useLanguage } from '../../../src/i18n/provider';
import { todayDateOnly } from '../../../src/lib/dates/date-only';
import { useTheme } from '../../../src/theme/provider';

export default function CountdownShareScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const db = useSQLiteContext();
  const { t, language } = useLanguage();
  const [photoMode, setPhotoMode] = useState(false);
  const { colors } = useTheme();
  const [detail, setDetail] = useState<EventDetailRecord | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [loadedDay, setLoadedDay] = useState('');
  const preview = useRef<View>(null);
  const exporting = useRef(false);
  const photoPreview = useRef<View>(null);

  const load = useCallback(async () => {
    const today = todayDateOnly();
    const result = await getEventDetail(db, eventId);
    return { today, result };
  }, [db, eventId]);

  useFocusEffect(useCallback(() => {
    let active = true;
    function refresh() {
      void load().then(({ today, result }) => {
        if (active) {
          setLoadedDay(today);
          setDetail(result);
        }
      }).catch(() => { if (active) setDetail(null); });
    }
    refresh();
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') refresh(); });
    return () => { active = false; subscription.remove(); };
  }, [load]));

  async function exportCard(action: ExportAction, size?: Frame) {
    const target = size ? photoPreview : preview;
    if (!target.current || exporting.current) return;
    exporting.current = true;
    setBusy(true);
    let image: string | null = null;
    try {
      if (loadedDay !== todayDateOnly()) {
        const { today, result } = await load();
        setLoadedDay(today);
        setDetail(result);
        Alert.alert(t('Countdown refreshed', 'ရက်တွက်ကတ် အသစ်ပြန်တွက်ပြီးပါပြီ'),
          t('Check the updated preview before exporting.', 'ပုံမထုတ်ခင် ကတ်အသစ်ကို အရင်ကြည့်ပါ။'));
        return;
      }
      if (action === 'share' && !await Sharing.isAvailableAsync()) throw new Error('Sharing unavailable');
      if (action === 'save' && Platform.OS === 'android' && Platform.Version < 30) {
        const permission = await requestPermissionsAsync(true, []);
        if (!permission.granted) {
          Alert.alert(t('Gallery permission needed', 'Gallery သိမ်းခွင့် လိုပါတယ်'),
            t('Allow storage access in Settings or use Share PNG instead.',
              'ဖုန်း Settings မှာ သိမ်းခွင့်ပေးပါ၊ ဒါမှမဟုတ် PNG မျှဝေပါ။'));
          return;
        }
      }
      // ViewShot Android takes pixels, whereas iOS renders in points at screen scale.
      const scale = Platform.OS === 'ios' ? PixelRatio.get() : 1;
      const dimensions = size ? { width: size.width / scale, height: size.height / scale } : {};
      image = await captureRef(target, { format: 'png', result: 'tmpfile', ...dimensions });
      if (action === 'save') {
        if (Platform.OS === 'android') {
          // Insert once into the named MediaStore path, without looking up other photos.
          if (Platform.Version >= 30) await Album.create('Loki-Daty', [image], false);
          else await createAlbumAsync('Loki-Daty', undefined, false, image);
          Alert.alert(t('Saved to Loki-Daty', 'Loki-Daty ထဲ သိမ်းပြီးပါပြီ'),
            t('Find your card in Gallery → Albums → Loki-Daty.', 'Gallery → Albums → Loki-Daty ထဲမှာ ကတ်ကို ရှာနိုင်ပါတယ်။'));
        } else {
          await saveToLibraryAsync(image);
          Alert.alert(t('Saved to Photos', 'Photos ထဲ သိမ်းပြီးပါပြီ'));
        }
        return;
      }
      await Sharing.shareAsync(image, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: t('Share countdown', 'ရက်တွက်ကတ် မျှဝေရန်') });
      // Android receivers may open the URI after shareAsync returns; leave successful files in cache.
      image = null;
    } catch {
      Alert.alert(action === 'save' ? t('Could not save to Gallery', 'Gallery ထဲ သိမ်းမရပါ') :
        t('Could not share the countdown card', 'ရက်တွက်ကတ် မျှဝေလို့ မရပါ'));
    } finally {
      if (image) releaseCapture(image);
      exporting.current = false;
      setBusy(false);
    }
  }

  const celebration = detail ? celebrationLabel(detail.computed, detail.event.type, language) : null;

  return (
    <Page title="" subtitle="" showHero={false}>
      {detail === undefined ? <ActivityIndicator color={colors.accent} /> : !detail ?
        <Text style={{ color: colors.textSecondary }}>{t('Event not available.', 'မှတ်တမ်းကို ဖွင့်မရပါ။')}</Text> :
        <View key={detail.event.id} style={{ gap: 14 }}>
          {celebration && <View style={{ backgroundColor: colors.accentSoft, borderRadius: 22, padding: 14, gap: 4 }}>
            <Text style={{ color: colors.accent, fontWeight: '800' }}>{t('CELEBRATION CARD', 'ဂုဏ်ပြုကတ်')}</Text>
            <Text style={{ color: colors.textPrimary, fontWeight: '800', fontSize: 19 }}>{celebration}</Text>
          </View>}
          {Platform.OS !== 'web' && <View style={{ flexDirection: 'row', padding: 4, borderRadius: 28, backgroundColor: colors.surfaceAlt }}>
            {[false, true].map((photo) => {
              const active = photoMode === photo;
              const tint = active ? colors.accentText : colors.textSecondary;
              return <Pressable accessibilityRole="tab" accessibilityState={{ selected: active }} key={String(photo)}
                disabled={busy} onPress={() => setPhotoMode(photo)}
                style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 46,
                  gap: 6, padding: 6, backgroundColor: active ? colors.accent : 'transparent', borderRadius: 24 }}>
                <Ionicons name={photo ? 'images-outline' : 'color-palette-outline'} size={18} color={tint} />
                <Text style={{ color: tint, fontWeight: '800', flexShrink: 1 }}>
                  {photo ? t('Photo', 'ဓာတ်ပုံ') : t('Illustration', 'သရုပ်ဖော်ပုံ')}
                </Text>
              </Pressable>;
            })}
          </View>}
          <View style={{ display: photoMode ? 'none' : 'flex', gap: 14 }}>
            <CountdownStudio type={detail.event.type} title={detail.event.title}
              celebration={celebration}
              date={detail.computed.nextOccurrenceDate} days={detail.computed.daysUntil}
              preview={preview} busy={busy} onExport={(action) => { void exportCard(action); }} />
          </View>
          {Platform.OS !== 'web' && <View style={{ display: photoMode ? 'flex' : 'none' }}>
            <PhotoStudio type={detail.event.type} title={detail.event.title} profile={detail.event.profileImageUri}
              celebration={celebration}
              date={detail.computed.nextOccurrenceDate} days={detail.computed.daysUntil}
              preview={photoPreview} busy={busy} onExport={(action, size) => { void exportCard(action, size); }} />
          </View>}
        </View>
      }
    </Page>
  );
}
