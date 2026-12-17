import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useState, type ComponentProps, type Ref } from 'react';
import { Alert, Image, Keyboard, Modal, Pressable, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import { useLanguage } from '../../../i18n/provider';
import { useTheme } from '../../../theme/provider';
import type { EventType } from '../domain/types';
import { cardFrame, centered, formats, suggestedCaptions, photoSlots, type Format, type Frame, type Photo, type Layout } from '../lib/card-studio';
import { resolveExistingEventImageUri } from '../lib/media';
import { CropEditor } from './photo-crop';
import { designs, palettes, PhotoPrint, type Lettering } from './photo-print';

import { CardExportActions, type ExportAction } from './card-export-actions';

type Props = {
  type: EventType; title: string; days: number; date: string; profile: string | null;
  celebration: string | null;
  preview: Ref<View>; busy: boolean; onExport: (action: ExportAction, size: Frame) => void;
};
type Icon = ComponentProps<typeof Ionicons>['name'];

function Choice({ label, active, icon, onPress }: {
  label: string; active?: boolean; icon?: Icon; onPress: () => void;
}) {
  const { colors } = useTheme();
  const ink = active ? colors.accentText : colors.textPrimary;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress}
      style={({ pressed }) => [styles.chip, { opacity: pressed ? 0.68 : 1, backgroundColor: active ? colors.accent : colors.surfaceAlt }]}>
      {icon && <Ionicons name={icon} size={17} color={ink} />}
      <Text style={{ color: ink, fontWeight: '700', fontSize: 13, flexShrink: 1 }}>{label}</Text>
    </Pressable>
  );
}

export function PhotoStudio({ type, title, days, date, profile, celebration, preview, busy, onExport }: Props) {
  const { language, t } = useLanguage();
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const [layout, setLayout] = useState<Layout>('framed');
  const [format, setFormat] = useState<Format>('portrait');
  const [photos, setPhotos] = useState<(Photo | null)[]>([null, null, null]);
  const [loaded, setLoaded] = useState<Record<number, boolean>>({});
  const [revision, setRevision] = useState(0);
  const [active, setActive] = useState(0);
  const [review, setReview] = useState(false);
  const [confirmed, setConfirmed] = useState<Record<number, boolean>>({});
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [font, setFont] = useState<Lettering>(type === 'anniversary' ? 'serif' : 'bold');
  const [color, setColor] = useState(type);
  const [logo, setLogo] = useState(true);
  const [caption, setCaption] = useState('');
  const [customTitle, setCustomTitle] = useState(title);
  const suggestions = suggestedCaptions(type, language);
  const size = formats[format];
  const maxHeight = Math.max(380, height * 0.55);
  const frame = cardFrame(Math.min(width - 48, 410, maxHeight * size.width / size.height), format);
  const slots = photoSlots(type, layout, frame);
  const photo = photos[active];
  const complete = slots.every((_, i) => photos[i] && loaded[i]);
  const failed = slots.findIndex((_, i) => loaded[i] === false);
  const ready = slots.every((_, i) => confirmed[i]);
  const canShare = complete && Boolean(customTitle.trim()) && !busy && !picking;
  const heading = [styles.heading, { color: colors.textPrimary }];
  const hint = [styles.hint, { color: colors.textSecondary }];
  const field = [styles.field, { color: colors.textPrimary, backgroundColor: colors.surfaceAlt }];
  const background = { backgroundColor: colors.surface, borderColor: colors.border };

  function reloadPrint() {
    setLoaded({});
    setRevision((v) => v + 1);
  }

  function replacePhoto(index: number, next: Photo | null) {
    setPhotos((current) => current.map((old, i) => i === index ? next : old));
    reloadPrint();
  }

  async function choose(index: number, fromProfile: boolean) {
    if (busy || picking) return;
    setPicking(true);
    try {
      let uri: string;
      if (fromProfile) {
        const existing = resolveExistingEventImageUri(profile);
        if (!existing) throw new Error('Missing event photo');
        uri = existing;
      } else {
        const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
        if (result.canceled || !result.assets[0]) return;
        uri = result.assets[0].uri;
      }
      const dimensions = await Image.getSize(uri);
      if (!(dimensions.width > 0 && dimensions.height > 0)) throw new Error('Invalid photo');
      replacePhoto(index, { uri, ratio: dimensions.width / dimensions.height, crop: centered });
    } catch {
      Alert.alert(t('Unable to open photo', 'ဓာတ်ပုံ ဖွင့်မရပါ'), t('Please choose another image.', 'အခြားပုံတစ်ပုံ ရွေးပါ။'));
    } finally {
      setPicking(false);
    }
  }

  function pressSlot(index: number) {
    setActive(index);
    if (photos[index]) setEditing(true);
    else if (!profile) void choose(index, false);
    else Alert.alert(t('Choose a photo', 'ဓာတ်ပုံရွေးပါ'), undefined, [
      { text: t('Gallery', 'ပုံများ'), onPress: () => { void choose(index, false); } },
      { text: t('Event photo', 'မှတ်တမ်းပုံ'), onPress: () => { void choose(index, true); } },
      { text: t('Cancel', 'မလုပ်တော့ပါ'), style: 'cancel' },
    ]);
  }

  const content = {
    frame, slots, layout, photos, type, title: customTitle.trim(), days, date, caption: caption.trim(),
    logo, palette: palettes[color], font, celebration,
  };

  return (
    <View pointerEvents={busy || picking ? 'none' : 'auto'} style={styles.section}>
      <View style={styles.row}>
        {designs[type].map((design) => (
          <Choice key={design.layout} label={t(...design.name)} active={layout === design.layout}
            onPress={() => {
              setActive(0);
              setLayout(design.layout);
              reloadPrint();
            }} />
        ))}
      </View>
      <View style={styles.stage}>
        <PhotoPrint key={revision} {...content} onPress={pressSlot} onReady={(i, success) =>
            setLoaded((v) => v[i] === success ? v : { ...v, [i]: success })} />
      </View>
      <View style={styles.between}>
        <Text style={[hint, { flex: 1 }]}>{failed >= 0
          ? t('Replace photo ' + (failed + 1) + '. It could not load.', 'ပုံ ' + (failed + 1) + ' ဖွင့်မရပါ။ အစားထိုးပါ။')
          : t('Tap a frame to add or crop', 'ပုံထည့်ရန်၊ ဖြတ်ရန် ပုံဘောင်ကိုနှိပ်ပါ')}</Text>
        <Text style={[styles.dimensions, { color: colors.accent }]}>{size.width} × {size.height}</Text>
      </View>
      <View style={[styles.panel, background]}>
        <View style={styles.between}>
          <Text style={heading}>{t('Photos', 'ဓာတ်ပုံများ')}</Text>
          {slots.length > 1 && <View style={styles.row}>
            {slots.map((_, i) => <Choice key={i} label={String(i + 1)} active={active === i}
              icon={photos[i] ? 'image-outline' : 'add'} onPress={() => setActive(i)} />)}
          </View>}
        </View>
        <View style={styles.row}>
          <Choice icon="images-outline" label={t('Gallery', 'ဖုန်းထဲကပုံ')} onPress={() => { void choose(active, false); }} />
          {profile && <Choice icon="person-circle-outline" label={t('Event photo', 'မှတ်တမ်းပုံ')} onPress={() => { void choose(active, true); }} />}
          {photo && <>
            <Choice icon="crop-outline" label={t('Crop', 'ပုံဖြတ်ရန်')} onPress={() => setEditing(true)} />
            <Choice icon="close" label={t('Remove', 'ဖယ်ရန်')} onPress={() => replacePhoto(active, null)} />
          </>}
        </View>
        <View style={[styles.line, { backgroundColor: colors.border }]} />
        <Text style={heading}>{t('Format', 'အရွယ်အစား')}</Text>
        <View style={styles.row}>
          {(['square', 'portrait', 'story'] as const).map((key) => (
            <Choice key={key} label={key === 'square' ? t('Square', 'စတုရန်း') :
              key === 'portrait' ? t('Portrait', 'ဒေါင်လိုက်') : t('Story', 'စတိုရီ')}
              active={format === key} onPress={() => { setFormat(key); reloadPrint(); }} />
          ))}
        </View>
      </View>
      <View style={[styles.panel, background]}>
        <Text style={heading}>{t('On the card', 'ကတ်ပေါ်ကစာ')}</Text>
        <TextInput accessibilityLabel={t('Card title', 'ကတ်ခေါင်းစဉ်')} value={customTitle} onChangeText={setCustomTitle}
          style={field} maxLength={80} placeholder={t('Card title', 'ကတ်ခေါင်းစဉ်')} placeholderTextColor={colors.textMuted} />
        <TextInput accessibilityLabel={t('Caption', 'စာတန်း')} style={field} value={caption}
          onChangeText={(value) => setCaption(value.replace(/[\r\n]+/g, ' '))} maxLength={90} multiline
          placeholder={t('Write a caption…', 'စာတန်းရေးပါ…')} placeholderTextColor={colors.textMuted} />
        <View style={styles.row}>
          <Choice icon="sparkles-outline" label={t('Suggest a caption', 'စာတန်း အကြံပြုရန်')}
            onPress={() => setCaption(suggestions[caption === suggestions[0] ? 1 : 0])} />
          {caption !== '' && <Choice label={t('Clear', 'ရှင်းရန်')} onPress={() => setCaption('')} />}
        </View>
        <Text style={heading}>{t('Type & color', 'စာလုံးပုံစံနဲ့ အရောင်')}</Text>
        <View style={styles.row}>
          {(['bold', 'serif', 'mono'] as const).map((key) => <Choice key={key} active={key === font}
            label={key === 'bold' ? t('Bold', 'အထူ') : key === 'serif' ? t('Serif', 'အလှ') : t('Mono', 'မိုနို')}
            onPress={() => setFont(key)} />)}
        </View>
        <View style={styles.row}>
          {(['anniversary', 'birthday', 'custom'] as const).map((key) => {
            const palette = palettes[key];
            return <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: key === color }}
              accessibilityLabel={key === 'anniversary' ? t('Rose', 'နှင်းဆီ') : key === 'birthday' ? t('Peach', 'မက်မွန်') : t('Mint', 'စိမ်းနု')}
              onPress={() => setColor(key)} style={[styles.color, { backgroundColor: palette.paper,
                borderColor: key === color ? colors.accent : colors.border }]}>
              <View style={[styles.dot, { backgroundColor: layout === 'cover' ? palette.glow : palette.accent }]}>
                {key === color && <Ionicons name="checkmark" size={16} color={layout === 'cover' ? palette.ink : palette.paper} />}
              </View>
            </Pressable>;
          })}
        </View>
        <View style={styles.between}>
          <Text style={hint}>{t('Show Loki · Daty', 'Loki · Daty ပြရန်')}</Text>
          <Switch value={logo} onValueChange={setLogo} accessibilityLabel={t('Show logo', 'တံဆိပ်ပြရန်')} />
        </View>
      </View>
      <Text style={hint}>{t('The PNG includes the photos and text shown above. Your original event stays unchanged.',
        'အပေါ်မှာမြင်ရတဲ့ ဓာတ်ပုံနဲ့ စာတွေ PNG ထဲမှာ ပါမယ်။ မူရင်းမှတ်တမ်းကို မပြောင်းပါဘူး။')}</Text>
      <Pressable accessibilityRole="button" disabled={!canShare} onPress={() => {
        Keyboard.dismiss();
        setConfirmed({});
        setReview(true);
      }}
        style={({ pressed }) => [styles.share, { backgroundColor: colors.accent, opacity: !canShare || pressed ? 0.55 : 1 }]}>
        <Ionicons name="share-social-outline" color={colors.accentText} size={20} />
        <Text style={{ color: colors.accentText, fontWeight: '800', flexShrink: 1 }}>
          {busy ? t('Preparing image…', 'ပုံထုတ်နေသည်…') : !customTitle.trim() ? t('Enter a title', 'ခေါင်းစဉ်ရေးပါ') :
            !complete ? t('Fill all photo frames', 'ပုံဘောင်အားလုံး ပုံထည့်ပါ') : t('Preview card', 'ကတ်အရင်ကြည့်ရန်')}
        </Text>
      </Pressable>
      {review && <Modal onRequestClose={() => { if (!busy) setReview(false); }} animationType="fade">
        <SafeAreaView style={[styles.review, { backgroundColor: colors.background }]}>
          <Text style={heading}>{t('Final preview', 'မျှဝေမည့်ပုံ')} · {size.width} × {size.height}</Text>
          <View pointerEvents="none">
            <PhotoPrint {...content} preview={preview} onPress={() => {}} onReady={(i, success) =>
              setConfirmed((v) => v[i] === success ? v : { ...v, [i]: success })} />
          </View>
          {Object.values(confirmed).includes(false) && <Text style={hint}>
            {t('A photo could not load. Go back and replace it.', 'ပုံဖွင့်မရပါ။ နောက်ပြန်သွားပြီး ပုံပြောင်းပါ။')}
          </Text>}
          <View style={styles.row}>
            <Pressable accessibilityRole="button" disabled={busy} style={[styles.chip, { backgroundColor: colors.surfaceAlt }]}
              onPress={() => setReview(false)}>
              <Text style={{ color: colors.textPrimary }}>{t('Edit', 'ပြင်ရန်')}</Text>
            </Pressable>
            <CardExportActions busy={busy} ready={ready && canShare} onExport={(action) => onExport(action, size)} />
          </View>
        </SafeAreaView>
      </Modal>}
      {editing && photo && <CropEditor photo={photo} frame={slots[active]} round={Boolean(slots[active].round)}
        onCancel={() => setEditing(false)} onSave={(crop) => {
          replacePhoto(active, { ...photo, crop });
          setEditing(false);
        }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  review: { flex: 1, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', gap: 16 },
  row: { flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' },
  panel: { padding: 14, borderRadius: 24, borderWidth: 1, gap: 12 },
  stage: { alignSelf: 'center', overflow: 'hidden', borderRadius: 14 },
  dimensions: { fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  line: { height: 1, marginVertical: 2 },
  heading: { fontWeight: '800', fontSize: 16 },
  hint: { fontSize: 13, lineHeight: 21 },
  chip: { flexDirection: 'row', gap: 5, minHeight: 44, borderRadius: 22, paddingHorizontal: 12,
    paddingVertical: 7, alignItems: 'center', justifyContent: 'center' },
  field: { padding: 12, fontSize: 15, borderRadius: 15, minHeight: 48 },
  color: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 22, height: 22, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  share: { borderRadius: 28, flexDirection: 'row', gap: 9, alignItems: 'center', justifyContent: 'center', padding: 16 },
});
