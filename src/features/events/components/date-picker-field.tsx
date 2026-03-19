import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { useState } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  formatDateOnly,
  formatDisplayDate,
  isValidDateOnly,
  localDateFromDateOnly,
} from '../../../lib/dates/date-only';
import { useTheme } from '../../../theme/provider';
import { radius, spacing, type ThemeColors } from '../../../theme/tokens';

type DatePickerFieldProps = {
  value: string;
  onChange: (value: string) => void;
};

function getPickerDate(value: string) {
  if (isValidDateOnly(value)) {
    return localDateFromDateOnly(value);
  }

  return new Date();
}

export function DatePickerField({ value, onChange }: DatePickerFieldProps) {
  const { colors, resolvedColorScheme } = useTheme();
  const styles = createStyles(colors);
  const [showInlinePicker, setShowInlinePicker] = useState(false);
  const pickerDate = getPickerDate(value);
  const hasValue = isValidDateOnly(value);

  function commitDate(nextDate: Date) {
    onChange(formatDateOnly(nextDate));
  }

  function handleNativeChange(event: DateTimePickerEvent, selectedDate?: Date) {
    if (event.type !== 'set' || !selectedDate) {
      return;
    }

    commitDate(selectedDate);
  }

  function openPicker() {
    Keyboard.dismiss();

    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: pickerDate,
        mode: 'date',
        onChange: handleNativeChange,
      });
      return;
    }

    if (!hasValue) {
      commitDate(pickerDate);
    }

    setShowInlinePicker((current) => !current);
  }

  return (
    <View style={styles.wrapper}>
      <Pressable onPress={openPicker} style={styles.trigger}>
        <View style={styles.copy}>
          <Text style={[styles.valueText, !hasValue ? styles.placeholderText : null]}>
            {hasValue ? formatDisplayDate(value) : 'Select a date'}
          </Text>
          <Text style={styles.supportingText}>
            {hasValue ? value : 'Open the device calendar picker'}
          </Text>
        </View>
        <Text style={styles.actionText}>{showInlinePicker ? 'Hide' : 'Pick'}</Text>
      </Pressable>

      {Platform.OS === 'ios' && showInlinePicker ? (
        <View style={styles.inlinePicker}>
          <DateTimePicker
            value={pickerDate}
            mode="date"
            display="spinner"
            onChange={handleNativeChange}
            themeVariant={resolvedColorScheme}
          />
        </View>
      ) : null}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrapper: {
      gap: spacing.sm,
    },
    trigger: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.md,
      borderWidth: 1,
      flexDirection: 'row',
      gap: spacing.md,
      justifyContent: 'space-between',
      minHeight: 52,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    copy: {
      flex: 1,
      gap: 4,
    },
    valueText: {
      color: colors.textPrimary,
      fontSize: 16,
      fontWeight: '600',
    },
    placeholderText: {
      color: colors.textMuted,
      fontWeight: '500',
    },
    supportingText: {
      color: colors.textMuted,
      fontSize: 13,
    },
    actionText: {
      color: colors.accent,
      fontSize: 14,
      fontWeight: '700',
    },
    inlinePicker: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.md,
      borderWidth: 1,
      overflow: 'hidden',
      paddingHorizontal: spacing.xs,
    },
  });
}
