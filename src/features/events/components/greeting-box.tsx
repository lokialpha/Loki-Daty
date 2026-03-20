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
  description: string;
  message: string;
  eyebrow?: string;
};

type ClipboardNavigator = {
  clipboard?: {
    writeText?: (value: string) => Promise<void>;
  };
};

export function GreetingBox({
  title,
  description,
  message,
  eyebrow = 'Offline Greeting',
}: GreetingBoxProps) {
  const { colors } = useTheme();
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
      Alert.alert('Copy unavailable', 'The greeting could not be copied on this device.');
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={styles.eyebrow}>{eyebrow}</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.description}>{description}</Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Offline</Text>
        </View>
      </View>

      <View style={styles.messageCard}>
        <Text style={styles.messageText}>{message}</Text>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Built from local templates and saved event data only.</Text>
        <Pressable onPress={handleCopy} style={styles.copyButton}>
          <Text style={styles.copyButtonText}>{copied ? 'Copied' : 'Copy'}</Text>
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
    header: {
      alignItems: 'flex-start',
      flexDirection: 'row',
      gap: spacing.md,
      justifyContent: 'space-between',
    },
    headerCopy: {
      flex: 1,
      gap: spacing.xs,
    },
    eyebrow: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.8,
      textTransform: 'uppercase',
    },
    title: {
      color: colors.textPrimary,
      fontSize: 20,
      fontWeight: '800',
    },
    description: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
    badge: {
      backgroundColor: colors.accentSoft,
      borderRadius: 999,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },
    badgeText: {
      color: colors.textPrimary,
      fontSize: 12,
      fontWeight: '700',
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
