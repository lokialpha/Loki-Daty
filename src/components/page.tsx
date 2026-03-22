import type { ReactNode } from 'react';
import type { Edge } from 'react-native-safe-area-context';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../theme/provider';
import { radius, spacing, type ThemeColors } from '../theme/tokens';

type PageProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
  showHero?: boolean;
  safeAreaEdges?: Edge[];
};

export function Page({
  title,
  subtitle,
  children,
  showHero = true,
  safeAreaEdges = ['left', 'right', 'bottom'],
}: PageProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  return (
    <SafeAreaView style={styles.safeArea} edges={safeAreaEdges}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {showHero ? (
          <View style={styles.hero}>
            <View style={styles.confettiRow}>
              <View style={[styles.confettiDot, styles.confettiCoral]} />
              <View style={[styles.confettiDot, styles.confettiGold]} />
              <View style={[styles.confettiDot, styles.confettiTeal]} />
              <View style={[styles.confettiDot, styles.confettiBlue]} />
            </View>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>
        ) : null}
        <View style={styles.children}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safeArea: {
      backgroundColor: colors.background,
      flex: 1,
    },
    content: {
      padding: spacing.lg,
    },
    hero: {
      backgroundColor: colors.surfaceAlt,
      borderColor: colors.border,
      borderRadius: radius.xl,
      borderWidth: 1,
      gap: spacing.sm,
      marginBottom: spacing.lg,
      padding: spacing.lg,
    },
    confettiRow: {
      flexDirection: 'row',
      gap: spacing.xs,
      marginBottom: spacing.xs,
    },
    confettiDot: {
      borderRadius: 999,
      height: 10,
      width: 34,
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
    confettiBlue: {
      backgroundColor: colors.celebrateBlue,
    },
    title: {
      color: colors.textPrimary,
      fontSize: 28,
      fontWeight: '800',
    },
    subtitle: {
      color: colors.textSecondary,
      fontSize: 16,
      lineHeight: 24,
    },
    children: {
      gap: spacing.md,
    },
  });
}
