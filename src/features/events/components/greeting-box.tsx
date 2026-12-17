import { useLanguage } from '../../../i18n/provider';
import { useEffect, useState } from 'react';

import {
  Alert,
  Clipboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useTheme } from '../../../theme/provider';
import { radius, spacing, type ThemeColors } from '../../../theme/tokens';

type GreetingBoxProps = {
  title: string;
  message: string;
};

type ClipboardNavigator = {
  clipboard?: {
    writeText?: (value: string) => Promise<void>;
  };
};

export function GreetingBox({
  title,
  message,
}: GreetingBoxProps) {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const styles = createStyles(colors);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }

    const timeoutId = setTimeout(() => {
      setCopied(false);
    }, 1800);

    return () => {
      clearTimeout(timeoutId);
    };
  }, [copied]);

  async function handleCopy() {
    try {
      const clipboardNavigator = (globalThis as { navigator?: ClipboardNavigator }).navigator;

      if (Platform.OS === 'web' && clipboardNavigator?.clipboard?.writeText) {
        await clipboardNavigator.clipboard.writeText(message);
      } else {
        Clipboard.setString(message);
      }

      setCopied(true);
    } catch {
      Alert.alert(t('Copy unavailable', 'ကူးယူ၍ မရပါ'), t('Could not copy the greeting.', 'ဆုတောင်းစာကို ကူးယူ၍ မရပါ။'));
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.messageCard}>
        <Text style={styles.messageText}>{message}</Text>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>{t('Made offline', 'ဖုန်းထဲမှာ ဖန်တီးထားသည်')}</Text>
        <Pressable onPress={handleCopy} style={styles.copyButton}>
          <Text style={styles.copyButtonText}>{copied ? t('Copied', 'ကူးပြီးပါပြီ') : t('Copy', 'ကူးယူရန်')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.lg,
      borderWidth: 1,
      gap: spacing.md,
      padding: spacing.lg,
    },
    title: {
      color: colors.textPrimary,
      fontSize: 20,
      fontWeight: '800',
    },
    messageCard: {
      backgroundColor: colors.background,
      borderRadius: radius.md,
      padding: spacing.md,
    },
    messageText: {
      color: colors.textPrimary,
      fontSize: 16,
      lineHeight: 24,
    },
    footer: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing.md,
      justifyContent: 'space-between',
    },
    footerText: {
      color: colors.textMuted,
      flex: 1,
      fontSize: 13,
      lineHeight: 18,
    },
    copyButton: {
      alignItems: 'center',
      backgroundColor: colors.accent,
      borderRadius: 999,
      justifyContent: 'center',
      minHeight: 42,
      minWidth: 88,
      paddingHorizontal: spacing.md,
    },
    copyButtonText: {
      color: colors.accentText,
      fontSize: 14,
      fontWeight: '700',
    },
  });
}
