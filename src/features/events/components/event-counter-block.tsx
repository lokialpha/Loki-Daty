import { StyleSheet, Text, View } from 'react-native';

import { useLiveNow } from '../../../lib/hooks/use-live-now';
import { getCounterPresentation } from '../../../lib/dates/event-metrics';
import { useTheme } from '../../../theme/provider';
import { spacing, type ThemeColors } from '../../../theme/tokens';
import type { EventRecord } from '../domain/types';

export type EventCounterBlockProps = {
  event: Pick<EventRecord, 'type' | 'anchorDate' | 'counterStyle'>;
  focused?: boolean;
};

export function EventCounterBlock({ event, focused = true }: EventCounterBlockProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const now = useLiveNow({ enabled: focused });
  const presentation = getCounterPresentation(event, now);

  if (presentation.style === 'hidden') {
    return null;
  }

  return (
    <View style={styles.container}>
      {presentation.primaryLine ? (
        <Text style={styles.primaryLine}>{presentation.primaryLine}</Text>
      ) : null}
      {presentation.secondaryLine ? (
        <Text style={styles.secondaryLine}>{presentation.secondaryLine}</Text>
      ) : null}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      gap: spacing.xs,
    },
    primaryLine: {
      color: colors.textPrimary,
      fontSize: 24,
      fontWeight: '800',
      lineHeight: 30,
    },
    secondaryLine: {
      color: colors.textSecondary,
      fontSize: 16,
      fontWeight: '700',
      lineHeight: 22,
    },
  });
}
