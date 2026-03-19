import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { Page } from '../src/components/page';
import { SectionCard } from '../src/components/section-card';
import { useTheme } from '../src/theme/provider';
import { spacing, type ThemeColors } from '../src/theme/tokens';

export default function NotFoundScreen() {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  return (
    <Page
      title="Page not found"
      subtitle="This route is not part of the Loki - Daty MVP scaffold."
    >
      <SectionCard
        eyebrow="Router"
        title="Check the planned routes"
        description="The scaffold currently includes the home screen, event list, add event, event detail, and edit event routes."
      />
      <Link href="/" asChild>
        <Pressable style={styles.button}>
          <Text style={styles.buttonText}>Back to Home</Text>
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
