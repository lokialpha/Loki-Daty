import { localDay } from '../../../i18n/format';
import { useLanguage } from '../../../i18n/provider';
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
  isValidDateOnly,
  localDateFromDateOnly,
} from '../../../lib/dates/date-only';
import { useTheme } from '../../../theme/provider';
import { radius, spacing, type ThemeColors } from '../../../theme/tokens';

type DatePickerFieldProps = {
  value: string;
  onChange: (value: string) => void;
  minimumDate?: Date;
};

function getPickerDate(value: string) {
  if (isValidDateOnly(value)) {
    return localDateFromDateOnly(value);
  }

  return new Date();
}

export function DatePickerField({ value, onChange, minimumDate }: DatePickerFieldProps) {
  const { colors, resolvedColorScheme } = useTheme();
  const { t, language } = useLanguage();
  const styles = createStyles(colors);
  const [showInlinePicker, setShowInlinePicker] = useState(false);
  const selectedDate = getPickerDate(value);
  const pickerDate = minimumDate && selectedDate < minimumDate ? minimumDate : selectedDate;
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
        minimumDate,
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
            {hasValue ? localDay(pickerDate, language) : t("Select a date", "ရက်စွဲရွေးရန်")}
          </Text>
          <Text style={styles.supportingText}>
            {hasValue ? value : t("Open the device calendar picker", "ပြက္ခဒိန်ဖွင့်ရန်")}
          </Text>
        </View>
        <Text style={styles.actionText}>{showInlinePicker ? t("Hide", "ပိတ်ရန်") : t("Pick", "ရွေးရန်")}</Text>
      </Pressable>

      {Platform.OS === 'ios' && showInlinePicker ? (
        <View style={styles.inlinePicker}>
          <DateTimePicker
            value={pickerDate}
            mode="date"
            minimumDate={minimumDate}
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
