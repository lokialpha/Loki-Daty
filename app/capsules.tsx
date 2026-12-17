import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import type { File } from 'expo-file-system';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  AccessibilityInfo, ActivityIndicator, Alert, Animated, AppState, Image, Platform,
  Pressable, StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';

import { Page } from '../src/components/page';
import { CapsuleHero } from '../src/features/capsules/design';
import { cancelCapsuleNotification, scheduleCapsuleNotification } from '../src/features/capsules/notifications';
import {
  CAPSULE_LETTER_LIMIT, CAPSULE_TITLE_LIMIT, capsuleIsReady, capsuleSchema, capsuleUnlockAt,
  type Capsule, type MediaKind,
} from '../src/features/capsules/model';
import {
  allocateCapsuleFile, capsuleFile, deleteCapsule, deleteCapsuleFile, insertCapsule, listCapsuleSummaries,
  openCapsule, pickCapsuleAsset, type CapsuleSummary,
} from '../src/features/capsules/storage';
import { DatePickerField } from '../src/features/events/components/date-picker-field';
import { countdown, localDay } from '../src/i18n/format';
import { useLanguage } from '../src/i18n/provider';
import { differenceInDays, formatDateOnly, isValidDateOnly, shiftDateOnly, todayDateOnly } from '../src/lib/dates/date-only';
import { createId } from '../src/lib/ids';
import { ensureNotificationPermissionAsync } from '../src/lib/notifications/service';
import { useTheme } from '../src/theme/provider';

type Asset = NonNullable<Awaited<ReturnType<typeof pickCapsuleAsset>>>;

export default function CapsulesScreen() {
  const db = useSQLiteContext();
  const { t, language } = useLanguage();
  const { colors } = useTheme();
  const { capsuleId } = useLocalSearchParams<{ capsuleId?: string }>();
  const [items, setItems] = useState<CapsuleSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState(false);
  const [title, setTitle] = useState('');
  const [letter, setLetter] = useState('');
  const [date, setDate] = useState(() => shiftDateOnly(todayDateOnly(), 1));
  const [notify, setNotify] = useState(Platform.OS !== 'web');
  const [assets, setAssets] = useState<Partial<Record<MediaKind, Asset>>>({});
  const [busy, setBusy] = useState(false);
  const [opened, setOpened] = useState<Capsule | null>(null);
  const [now, setNow] = useState(Date.now);

  const refresh = useCallback(async () => {
    try {
      setItems(await listCapsuleSummaries(db));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [db]);

  useFocusEffect(useCallback(() => {
    void refresh();
    setNow(Date.now());
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(Date.now());
    });
    return () => subscription.remove();
  }, [refresh]));

  const nextUnlock = items?.find((item) => !capsuleIsReady(item.unlockAt, now))?.unlockAt;
  useEffect(() => {
    const today = new Date(now);
    const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1).getTime();
    const nextUpdate = Math.min(midnight, nextUnlock ? Date.parse(nextUnlock) : Infinity);
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, nextUpdate - Date.now()));
    return () => clearTimeout(timer);
  }, [nextUnlock, now]);

  useEffect(() => {
    if (!capsuleId || !items) return;
    let active = true;
    void openCapsule(db, capsuleId).then((capsule) => {
      if (active && capsule) setOpened(capsule);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [capsuleId, db, items]);

  function dismissCapsule() {
    if (capsuleId) router.setParams({ capsuleId: '' });
    setOpened(null);
  }

  async function attach(kind: MediaKind) {
    setBusy(true);
    try {
      const result = await pickCapsuleAsset(kind);
      if (result) setAssets((previous) => ({ ...previous, [kind]: result }));
    } catch {
      Alert.alert(t('Attachment not supported', 'ဖိုင်ထည့်လို့ မရပါ'),
        t('Choose a supported file under 8 MB: JPG, PNG, WebP, M4A, MP3, WAV, AAC or OGG.',
          '8 MB ထက်မကြီးသော JPG၊ PNG၊ WebP၊ M4A၊ MP3၊ WAV၊ AAC သို့မဟုတ် OGG ဖိုင်ကို ရွေးပါ။'));
    } finally {
      setBusy(false);
    }
  }

  async function seal() {
    if (!title.trim() || !letter.trim() || !isValidDateOnly(date) || capsuleIsReady(capsuleUnlockAt(date))) {
      Alert.alert(t('Check your capsule', 'အမှတ်တရသေတ္တာကို စစ်ပါ'),
        t('Add a title, a letter and a future date.', 'ခေါင်းစဉ်၊ စာနဲ့ အနာဂတ်ရက်စွဲ ထည့်ပါ။'));
      return;
    }
    setBusy(true);
    const staged: File[] = [];
    const id = createId('capsule');
    try {
      const capsule = capsuleSchema.parse({ id, title, letter, unlockAt: capsuleUnlockAt(date), notify, photo: null, audio: null });
      for (const kind of ['photo', 'audio'] as const) {
        const asset = assets[kind];
        if (!asset) continue;
        const file = allocateCapsuleFile(id, kind, asset.extension);
        staged.push(file);
        asset.source.copy(file);
        capsule[kind] = file.name;
      }
      await insertCapsule(db, capsule);
      setDraft(false);
      setTitle('');
      setLetter('');
      setAssets({});
      setDate(shiftDateOnly(todayDateOnly(), 1));
      await refresh();
      if (notify) {
        const scheduled = await (async () => {
          if (await ensureNotificationPermissionAsync() !== 'granted') return false;
          await scheduleCapsuleNotification(capsule);
          return true;
        })().catch(() => false);
        if (!scheduled) Alert.alert(t('Capsule saved', 'အမှတ်တရ သိမ်းပြီးပါပြီ'),
          t('The notification could not be scheduled. You can still open it on its unlock date.',
            'အသိပေးချက် မသတ်မှတ်နိုင်ပါ။ သတ်မှတ်ရက်ရောက်ရင် app ထဲမှာ ဖွင့်လို့ရပါတယ်။'));
      }
    } catch {
      staged.forEach(deleteCapsuleFile);
      Alert.alert(t('Could not seal the capsule', 'အမှတ်တရ သော့ခတ်မရပါ'));
    } finally {
      setBusy(false);
    }
  }

  function confirmDelete(item: CapsuleSummary) {
    Alert.alert(t('Delete this capsule?', 'အမှတ်တရသေတ္တာကို ဖျက်မလား။'), undefined, [
      { text: t('Cancel', 'မလုပ်တော့ပါ'), style: 'cancel' },
      { text: t('Delete', 'ဖျက်ရန်'), style: 'destructive', onPress: () => {
        setBusy(true);
        void deleteCapsule(db, item.id)
          .then(async () => {
            await cancelCapsuleNotification(item.id).catch(() => {});
            dismissCapsule();
            await refresh();
          })
          .catch(() => Alert.alert(t('Could not delete the capsule', 'အမှတ်တရသေတ္တာ ဖျက်မရပါ')))
          .finally(() => setBusy(false));
      } },
    ]);
  }

  const readyCount = items?.filter((item) => capsuleIsReady(item.unlockAt, now)).length ?? 0;
  const panel = [styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }];
  const body = { color: colors.textSecondary, lineHeight: 24 };
  const heading = [styles.heading, { color: colors.textPrimary }];
  const field = [styles.field, { borderColor: colors.border, backgroundColor: colors.surfaceAlt, color: colors.textPrimary }];
  return (
    <Page key={draft ? 'draft' : opened?.id ?? 'list'} title="" subtitle="" showHero={false}>
      {draft && <View style={panel}>
        <View style={styles.row}>
          <View style={[styles.stamp, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name="paper-plane-outline" size={22} color={colors.accent} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.status, { color: colors.accent }]}>{t('TO', 'လက်ခံသူ')}</Text>
            <Text style={heading}>{t('My future self', 'အနာဂတ်က ကိုယ်တိုင်')}</Text>
          </View>
        </View>
        <View style={[styles.rule, { backgroundColor: colors.border }]} />
        <TextInput accessibilityLabel={t('Capsule title', 'အမှတ်တရခေါင်းစဉ်')} placeholder={t('Capsule title', 'အမှတ်တရခေါင်းစဉ်')}
          placeholderTextColor={colors.textMuted} value={title} onChangeText={setTitle} maxLength={CAPSULE_TITLE_LIMIT} style={field} />
        <TextInput accessibilityLabel={t('Your letter', 'သင့်စာ')} placeholder={t('Write a letter…', 'စာတစ်စောင်ရေးပါ…')}
          placeholderTextColor={colors.textMuted} value={letter} onChangeText={setLetter} maxLength={CAPSULE_LETTER_LIMIT}
          multiline style={[field, { minHeight: 158, lineHeight: 25, textAlignVertical: 'top' }]} />
        <View style={styles.row}>
          <Ionicons name="calendar-outline" size={18} color={colors.accent} />
          <Text style={[body, { flex: 1 }]}>{t('Open at midnight on', 'ဖွင့်မည့်ရက်၊ ည ၁၂ နာရီ')}</Text>
        </View>
        {Platform.OS !== 'web' ? <DatePickerField value={date} onChange={setDate}
          minimumDate={new Date(new Date(now).setHours(24, 0, 0, 0))} /> :
          <TextInput accessibilityLabel="YYYY-MM-DD" placeholder="YYYY-MM-DD" style={field} value={date} onChangeText={setDate} />}
        {Platform.OS !== 'web' && <>
          <View style={styles.row}>
            <CapsuleButton quiet disabled={busy} icon="image-outline" label={t('Photo', 'ဓာတ်ပုံ')} onPress={() => { void attach('photo'); }} />
            <CapsuleButton quiet disabled={busy} icon="musical-notes-outline" label={t('Audio file', 'အသံဖိုင်')} onPress={() => { void attach('audio'); }} />
          </View>
          {(['photo', 'audio'] as const).map((kind) => assets[kind] && (
            <View key={kind} style={styles.row}>
              <Text numberOfLines={1} style={[body, { flex: 1 }]}>{assets[kind].name}</Text>
              <CapsuleButton quiet disabled={busy} label={t('Remove', 'ဖယ်ရန်')} onPress={() => setAssets((previous) => ({ ...previous, [kind]: undefined }))} />
            </View>
          ))}
          <View style={styles.row}>
            <Text style={[body, { flex: 1 }]}>{t('Notify me when it opens', 'ဖွင့်လို့ရတဲ့အခါ အသိပေးရန်')}</Text>
            <Switch accessibilityLabel={t('Unlock notification', 'ဖွင့်ရက် အသိပေးချက်')} value={notify} onValueChange={setNotify} />
          </View>
        </>}
        <Text style={body}>{t('Stored on this device. The seal is not encryption; keep exported backups private.',
          'ဖုန်းထဲမှာ သိမ်းပါတယ်။ သော့ခတ်မှုက encryption မဟုတ်လို့ ထုတ်ထားတဲ့ မိတ္တူကို သီးသန့်ထားပါ။')}</Text>
        <View style={styles.row}>
          <CapsuleButton disabled={busy} icon="lock-closed-outline" label={t('Seal capsule', 'သော့ခတ်သိမ်းရန်')} onPress={() => { void seal(); }} />
          <CapsuleButton quiet disabled={busy} label={t('Back', 'နောက်သို့')} onPress={() => setDraft(false)} />
        </View>
      </View>}
      {opened && !draft && <CapsuleReveal key={opened.id} capsule={opened} onClose={dismissCapsule} />}
      {!draft && !opened && <>
        <CapsuleHero ready={readyCount} sealed={(items?.length ?? 0) - readyCount} onCreate={() => setDraft(true)} />
        {Boolean(items?.length) && <Text style={heading}>{t('Your letters', 'သင့်စာများ')}</Text>}
        {failed && <CapsuleButton quiet label={t('Could not load. Retry', 'ဖွင့်မရပါ။ ထပ်စမ်းပါ')} onPress={() => { void refresh(); }} />}
        {!items && !failed && <ActivityIndicator color={colors.accent} />}
        {items?.length === 0 && <View style={[panel, { alignItems: 'center' }]}>
          <View style={styles.row}>
            {(['mail-outline', 'image-outline', 'musical-notes-outline'] as const).map((icon) =>
              <Ionicons key={icon} name={icon} size={21} color={colors.accent} />)}
          </View>
          <Text style={[body, { textAlign: 'center' }]}>{t('Add a photo or a recording to your first letter. Choose the day you want to open it.',
            'ပထမဆုံးစာမှာ ဓာတ်ပုံ၊ အသံဖိုင်တွေ တွဲပြီး ပြန်ဖွင့်မယ့်ရက် ရွေးပါ။')}</Text>
        </View>}
        {items?.map((item) => {
          const unlock = new Date(item.unlockAt);
          const ready = capsuleIsReady(item.unlockAt, now);
          const days = Math.max(0, differenceInDays(formatDateOnly(unlock), formatDateOnly(new Date(now))));
          const statusColor = ready ? colors.accent : colors.anniversary;
          return <View key={item.id} style={[panel, ready && { borderColor: colors.accent }]}>
            <View style={styles.row}>
              <View style={[styles.stamp, { backgroundColor: ready ? colors.accentSoft : colors.anniversarySoft }]}>
                <Ionicons name={ready ? 'mail-open-outline' : 'lock-closed-outline'} size={22} color={statusColor} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={[styles.status, { color: statusColor }]}>
                  {ready ? t('READY TO OPEN', 'ဖွင့်လို့ရပါပြီ') : days > 0 ? countdown(days, language) : t('Sealed', 'သော့ခတ်ထားသည်')}
                </Text>
                <Text style={{ color: colors.textSecondary }}>{localDay(unlock, language)}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={t('Delete ', 'ဖျက်ရန် ') + item.title}
                style={styles.trash} disabled={busy} onPress={() => confirmDelete(item)}>
                <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
              </Pressable>
            </View>
            <Text style={heading}>{item.title}</Text>
            <View style={[styles.rule, { backgroundColor: colors.border }]} />
            <View style={styles.row}>
              <Ionicons name="mail-outline" color={colors.textMuted} size={17} />
              <Text style={{ color: colors.textMuted }}>{t('Letter', 'စာ')}</Text>
              {item.hasPhoto && <>
                <Ionicons name="image-outline" color={colors.textMuted} size={17} />
                <Text style={{ color: colors.textMuted }}>{t('Photo', 'ဓာတ်ပုံ')}</Text>
              </>}
              {item.hasAudio && <>
                <Ionicons name="musical-notes-outline" color={colors.textMuted} size={17} />
                <Text style={{ color: colors.textMuted }}>{t('Audio', 'အသံ')}</Text>
              </>}
            </View>
            {ready && <CapsuleButton icon="mail-open-outline" disabled={busy} label={t('Open letter', 'စာဖွင့်ရန်')} onPress={() => {
                void openCapsule(db, item.id).then((capsule) => {
                  if (capsule) setOpened(capsule);
                  else setNow(Date.now());
                }).catch(() => setFailed(true));
              }} />}
          </View>;
        })}
      </>}
    </Page>
  );
}

function CapsuleReveal({ capsule, onClose }: { capsule: Capsule; onClose: () => void }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const progress = useRef(new Animated.Value(0)).current;
  const photo = capsuleFile(capsule.id, capsule.photo, 'photo');
  const audio = capsuleFile(capsule.id, capsule.audio, 'audio');

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (!active) return;
      if (reduce) { progress.setValue(1); return; }
      Animated.timing(progress, { toValue: 1, duration: 330, useNativeDriver: true }).start();
    }).catch(() => progress.setValue(1));
    return () => { active = false; progress.stopAnimation(); };
  }, [progress]);

  return (
    <Animated.View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border,
      opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }]}>
      <View style={styles.row}>
        <View style={[styles.stamp, { backgroundColor: colors.birthdaySoft }]}>
          <Ionicons name="heart" color={colors.birthday} size={20} />
        </View>
        <Text style={[styles.status, { color: colors.accent, flex: 1 }]}>{t('FROM MY PAST SELF', 'အတိတ်က ကိုယ်တိုင် ရေးခဲ့သောစာ')}</Text>
      </View>
      <View style={[styles.rule, { backgroundColor: colors.border }]} />
      <Text style={[styles.heading, { color: colors.textPrimary }]}>{capsule.title}</Text>
      <Text selectable style={{ color: colors.textPrimary, fontSize: 18, lineHeight: 31, fontFamily: 'serif' }}>{capsule.letter}</Text>
      {photo?.exists && <Image accessibilityLabel={t('Capsule photo', 'အမှတ်တရဓာတ်ပုံ')}
        source={{ uri: photo.uri }} resizeMode="contain" style={styles.photo} />}
      {audio?.exists && <CapsuleAudio uri={audio.uri} />}
      {((capsule.photo && !photo?.exists) || (capsule.audio && !audio?.exists)) &&
        <Text style={{ color: colors.textSecondary }}>{t('An attachment could not be found.', 'တွဲထားသည့် ဖိုင်တစ်ခု ရှာမတွေ့ပါ။')}</Text>}
      <CapsuleButton quiet label={t('Back to capsules', 'အမှတ်တရများသို့')} onPress={onClose} />
    </Animated.View>
  );
}

function CapsuleAudio({ uri }: { uri: string }) {
  const { t } = useLanguage();
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  return <CapsuleButton quiet label={status.playing ? t('Pause audio', 'အသံ ခဏရပ်ရန်') : t('Play audio', 'အသံ ဖွင့်ရန်')} onPress={() => {
    if (status.playing) player.pause();
    else {
      void (async () => {
        if (status.duration > 0 && status.currentTime >= status.duration) await player.seekTo(0);
        player.play();
      })().catch(() => Alert.alert(t('Could not play audio', 'အသံဖွင့်မရပါ')));
    }
  }} />;
}

function CapsuleButton({ label, onPress, quiet, disabled, icon }: {
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  label: string; onPress: () => void; quiet?: boolean; disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: quiet ? colors.surfaceAlt : '#DDF397',
        opacity: disabled ? 0.48 : pressed ? 0.78 : 1 }]}>
      {icon && <Ionicons name={icon} size={18} color={quiet ? colors.accent : '#1C301A'} />}
      <Text style={{ flexShrink: 1, color: quiet ? colors.textPrimary : '#1C301A', fontWeight: '800' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  panel: { borderRadius: 25, borderWidth: 1, padding: 16, gap: 12 },
  heading: { fontSize: 21, fontWeight: '800' },
  status: { fontSize: 12, letterSpacing: 1, fontWeight: '800' },
  field: { borderWidth: 1, borderRadius: 16, padding: 12, fontSize: 16 },
  stamp: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  trash: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  rule: { height: 1, width: '100%' },
  button: { flexDirection: 'row', gap: 7, alignItems: 'center', alignSelf: 'flex-start', minHeight: 46, justifyContent: 'center', borderRadius: 24, paddingHorizontal: 16, paddingVertical: 8 },
  photo: { width: '100%', aspectRatio: 1, borderRadius: 16 },
});
