import { useLanguage } from '../../../i18n/provider';
import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useTheme } from '../../../theme/provider';
import { radius, spacing, type ThemeColors } from '../../../theme/tokens';
import { PickerSheetField, type PickerSheetOption } from './picker-sheet-field';

type ReminderTimePickerFieldProps = {
  onChange: (value: string) => void;
  value: string;
};

const TIME_STEP_MINUTES = 5;

export function ReminderTimePickerField({
  onChange,
  value,
}: ReminderTimePickerFieldProps) {
  const { t } = useLanguage();
  if (Platform.OS === 'web') {
    return (
      <PickerSheetField
        onChange={onChange}
        options={buildTimeOptions(value)}
        placeholder={t("Select reminder time", "သတိပေးချိန်ရွေးပါ")}
        sheetSubtitle={t("Choose the local time when this reminder should be delivered.", "ဒေသစံတော်ချိန်အတိုင်း သတ်မှတ်ပါ။")}
        sheetTitle={t("Reminder time", "သတိပေးချိန်")}
        value={value}
      />
    );
  }

  return <NativeReminderTimePickerField onChange={onChange} value={value} />;
}

function NativeReminderTimePickerField({
  onChange,
  value,
}: ReminderTimePickerFieldProps) {
  const { colors, resolvedColorScheme } = useTheme();
  const { t } = useLanguage();
  const styles = createStyles(colors);
  const [showInlinePicker, setShowInlinePicker] = useState(false);
  const pickerDate = getPickerTime(value);
  const hasValue = isValidTimeLocal(value);

  function commitTime(nextDate: Date) {
    onChange(formatTimeLocal(nextDate));
  }

  function handleNativeChange(event: DateTimePickerEvent, selectedDate?: Date) {
    if (event.type !== 'set' || !selectedDate) {
      return;
    }

    commitTime(selectedDate);
  }

  function openPicker() {
    Keyboard.dismiss();

    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: pickerDate,
        mode: 'time',
        onChange: handleNativeChange,
      });
      return;
    }

    if (!hasValue) {
      commitTime(pickerDate);
    }

    setShowInlinePicker((current) => !current);
  }

  return (
    <View style={styles.wrapper}>
      <Pressable onPress={openPicker} style={styles.trigger}>
        <Text style={[styles.valueText, !hasValue ? styles.placeholderText : null]}>
          {hasValue ? formatTimeDisplay(value) : t("Select a time", "အချိန်ရွေးပါ")}
        </Text>
        <Ionicons
          color={colors.textMuted}
          name={showInlinePicker ? 'chevron-up' : 'chevron-down'}
          size={18}
        />
      </Pressable>

      {Platform.OS === 'ios' && showInlinePicker ? (
        <View style={styles.inlinePicker}>
          <DateTimePicker
            value={pickerDate}
            mode="time"
            display="spinner"
            onChange={handleNativeChange}
            themeVariant={resolvedColorScheme}
          />
        </View>
      ) : null}
    </View>
  );
}

function buildTimeOptions(currentValue: string): PickerSheetOption[] {
  const options: PickerSheetOption[] = [];

  for (let hour = 0; hour < 24; hour += 1) {
    for (let minute = 0; minute < 60; minute += TIME_STEP_MINUTES) {
      const value = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
      options.push({
        value,
        label: formatTimeDisplay(value),
      });
    }
  }

  if (isValidTimeLocal(currentValue) && !options.some((option) => option.value === currentValue)) {
    options.push({
      value: currentValue,
      label: formatTimeDisplay(currentValue),
    });
    options.sort((left, right) => compareTimeLocal(left.value, right.value));
  }

  return options;
}

function compareTimeLocal(left: string, right: string) {
  return timeLocalToMinutes(left) - timeLocalToMinutes(right);
}

function timeLocalToMinutes(value: string) {
  const [hours, minutes] = value.split(':').map((part) => Number.parseInt(part, 10));
  return hours * 60 + minutes;
}

function getPickerTime(value: string) {
  const date = new Date();

  if (isValidTimeLocal(value)) {
    const [hours, minutes] = value.split(':').map((part) => Number.parseInt(part, 10));
    date.setHours(hours, minutes, 0, 0);
    return date;
  }

  date.setHours(9, 0, 0, 0);
  return date;
}

function isValidTimeLocal(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function formatTimeLocal(value: Date) {
  return `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`;
}

function formatTimeDisplay(value: string) {
  if (!isValidTimeLocal(value)) {
    return value;
  }

  const [hours, minutes] = value.split(':').map((part) => Number.parseInt(part, 10));
  const meridiem = hours >= 12 ? 'PM' : 'AM';
  const displayHour = hours % 12 === 0 ? 12 : hours % 12;

  return `${displayHour}:${String(minutes).padStart(2, '0')} ${meridiem}`;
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
      minHeight: 50,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    valueText: {
      color: colors.textPrimary,
      flex: 1,
      fontSize: 16,
      fontWeight: '600',
    },
    placeholderText: {
      color: colors.textMuted,
      fontWeight: '500',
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
