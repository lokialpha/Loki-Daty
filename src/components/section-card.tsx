import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme/provider';
import { radius, spacing, type ThemeColors } from '../theme/tokens';

type SectionCardProps = {
  title: string;
  description: string;
  eyebrow?: string;
  children?: ReactNode;
};

export function SectionCard({ title, description, eyebrow, children }: SectionCardProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  return (
    <View style={styles.card}>
      <View style={styles.confettiRow}>
        <View style={[styles.confettiDot, styles.confettiCoral]} />
        <View style={[styles.confettiDot, styles.confettiGold]} />
        <View style={[styles.confettiDot, styles.confettiTeal]} />
      </View>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
      {children ? <View style={styles.children}>{children}</View> : null}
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
      gap: spacing.xs,
      padding: spacing.lg,
    },
    confettiRow: {
      flexDirection: 'row',
      gap: spacing.xs,
      marginBottom: spacing.xs,
    },
    confettiDot: {
      borderRadius: 999,
      height: 8,
      width: 22,
    },
    confettiCoral: {
      backgroundColor: colors.celebrateCoral,
    },
    confettiGold: {
      backgroundColor: colors.celebrateGold,
    },
    confettiTeal: {
      backgroundColor: colors.celebrateTeal,
    },
    eyebrow: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.8,
      marginBottom: spacing.xs,
      textTransform: 'uppercase',
    },
    title: {
      color: colors.textPrimary,
      fontSize: 18,
      fontWeight: '700',
    },
    description: {
      color: colors.textSecondary,
      fontSize: 15,
      lineHeight: 22,
    },
    children: {
      marginTop: spacing.sm,
    },
  });
}
