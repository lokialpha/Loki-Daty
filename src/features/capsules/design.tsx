import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../theme/provider';
import { useLanguage } from '../../i18n/provider';

type Icon = ComponentProps<typeof Ionicons>['name'];

export function FeatureLink({ icon, title, subtitle, onPress }: {
  icon: Icon; title: string; subtitle: string; onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [styles.link, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.76 : 1 }]}>
      <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}>
        <Ionicons name={icon} size={20} color={colors.accent} />
      </View>
      <View style={styles.copy}>
        <Text style={[styles.linkTitle, { color: colors.textPrimary }]}>{title}</Text>
        <Text style={{ color: colors.textSecondary }}>{subtitle}</Text>
      </View>
      <Ionicons name="arrow-up-outline" size={18} color={colors.accent} style={{ transform: [{ rotate: '45deg' }] }} />
    </Pressable>
  );
}

export function CapsuleHero({ ready, sealed, onCreate }: {
  ready: number; sealed: number; onCreate: () => void;
}) {
  const { t } = useLanguage();
  return (
    <View style={styles.hero}>
      <Image source={require('../../../assets/studio/capsule.svg')} style={styles.art} contentFit="contain" />
      <Text style={styles.title}>{t('Letters to the future', 'အနာဂတ်ဆီသို့ စာများ')}</Text>
      {ready + sealed > 0 ? (
        <View style={styles.totals}>
          <Ionicons name="mail-open-outline" size={17} color="#DDF397" />
          <Text style={styles.body}>{t(ready + ' ready', 'ဖွင့်နိုင်ပြီ ' + ready)}</Text>
          <View style={styles.dot} />
          <Ionicons name="lock-closed-outline" size={16} color="#FFA9B2" />
          <Text style={styles.body}>{t(sealed + ' sealed', 'သော့ခတ်ထား ' + sealed)}</Text>
        </View>
      ) : (
        <Text style={styles.body}>{t('What would you like to remember?', 'နောင်တစ်နေ့မှာ ဘာကို ပြန်အမှတ်ရချင်လဲ။')}</Text>
      )}
      <Pressable accessibilityRole="button" onPress={onCreate}
        style={({ pressed }) => [styles.compose, { opacity: pressed ? 0.8 : 1 }]}>
        <Ionicons name="create-outline" size={20} color="#173626" />
        <Text style={styles.cta}>{t('Write a letter', 'စာရေးရန်')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  link: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 24, borderWidth: 1, padding: 12 },
  icon: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, gap: 3 },
  linkTitle: { fontSize: 16, fontWeight: '800' },
  hero: { borderRadius: 32, backgroundColor: '#12352B', padding: 16, gap: 9, alignItems: 'center' },
  art: { width: '100%', height: 132 },
  title: { color: '#FFF9E7', fontFamily: 'serif', textAlign: 'center', fontSize: 24, fontWeight: '700' },
  totals: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', alignItems: 'center' },
  dot: { marginHorizontal: 2, width: 3, height: 3, borderRadius: 2, backgroundColor: '#719A7B' },
  body: { color: '#D7E8D4', fontSize: 14, textAlign: 'center' },
  compose: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 9, marginTop: 8,
    padding: 12, backgroundColor: '#DDF397', borderRadius: 28, minHeight: 48, alignSelf: 'stretch' },
  cta: { color: '#173626', fontSize: 16, fontWeight: '800' },
});
