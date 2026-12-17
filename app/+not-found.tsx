import { useLanguage } from '../src/i18n/provider';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { Page } from '../src/components/page';
import { useTheme } from '../src/theme/provider';
import { spacing, type ThemeColors } from '../src/theme/tokens';

export default function NotFoundScreen() {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const styles = createStyles(colors);

  return (
    <Page title={t('Page not found', 'စာမျက်နှာမတွေ့ပါ')} subtitle={t('This link is unavailable.', 'ဒီလင့်ခ်ကို ဖွင့်မရပါ။')}>
      <Link href="/" asChild>
        <Pressable style={styles.button}>
          <Text style={styles.buttonText}>{t('Back to Home', 'ပင်မသို့ပြန်ရန်')}</Text>
        </Pressable>
      </Link>
    </Page>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    button: {
      alignItems: 'center',
      backgroundColor: colors.accent,
      borderRadius: 999,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    buttonText: {
      color: colors.accentText,
      fontSize: 16,
      fontWeight: '700',
    },
  });
}
