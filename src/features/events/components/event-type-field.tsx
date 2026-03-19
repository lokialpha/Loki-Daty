import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { EventType } from '../domain/types';
import { EVENT_TYPE_OPTIONS } from '../forms/event-form-config';
import { useTheme } from '../../../theme/provider';
import { radius, spacing, type ThemeColors } from '../../../theme/tokens';

type EventTypeFieldProps = {
  value: EventType;
  onChange: (value: EventType) => void;
};

export function EventTypeField({ value, onChange }: EventTypeFieldProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  return (
    <View style={styles.row}>
      {EVENT_TYPE_OPTIONS.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[styles.option, selected ? styles.optionSelected : styles.optionIdle]}
          >
            <Text style={[styles.optionText, selected ? styles.optionTextSelected : styles.optionTextIdle]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    option: {
      alignItems: 'center',
      borderRadius: 999,
      flex: 1,
      minHeight: 48,
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
    },
    optionSelected: {
      backgroundColor: colors.accent,
    },
    optionIdle: {
      backgroundColor: colors.accentSoft,
    },
    optionText: {
      fontSize: 14,
      fontWeight: '700',
    },
    optionTextSelected: {
      color: colors.accentText,
    },
    optionTextIdle: {
      color: colors.textPrimary,
    },
  });
}
