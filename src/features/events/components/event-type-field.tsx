import { eventLabel } from '../../../i18n/format';
import { EventSymbol } from './event-symbol';
import { useLanguage } from '../../../i18n/provider';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { EventType } from '../domain/types';
import { EVENT_TYPE_OPTIONS } from '../forms/event-form-config';
import { useTheme } from '../../../theme/provider';
import { radius, spacing } from '../../../theme/tokens';

type EventTypeFieldProps = {
  value: EventType;
  onChange: (value: EventType) => void;
};

export function EventTypeField({ value, onChange }: EventTypeFieldProps) {
  const { colors } = useTheme();
  const { language } = useLanguage();
  const styles = createStyles();

  return (
    <View style={styles.row}>
      {EVENT_TYPE_OPTIONS.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            style={[styles.option, { borderColor: selected ? colors[option.value] : colors.border,
              backgroundColor: selected ? colors[`${option.value}Soft`] : colors.surface }]}
          >
            <EventSymbol type={option.value} size={36} />
            <Text style={[styles.optionText, { color: selected ? colors[option.value] : colors.textPrimary }]}>
              {eventLabel(option.value, language)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function createStyles() {
  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    option: {
      alignItems: 'center',
      borderRadius: radius.lg,
      borderWidth: 1.5,
      gap: 6,
      flex: 1,
      justifyContent: 'center',
      paddingVertical: 12,
    },
    optionText: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  });
}
