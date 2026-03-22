import { PickerSheetField, type PickerSheetOption } from './picker-sheet-field';

type ReminderDaysPickerFieldProps = {
  onChange: (value: string) => void;
  value: string;
};

const REMINDER_DAY_OPTIONS: PickerSheetOption[] = Array.from(
  { length: 366 },
  (_, daysBefore) => ({
    value: String(daysBefore),
    label: formatDaysBeforeLabel(daysBefore),
  })
);

export function ReminderDaysPickerField({
  onChange,
  value,
}: ReminderDaysPickerFieldProps) {
  const daysBefore = parseDaysBefore(value);

  return (
    <PickerSheetField
      onChange={onChange}
      options={REMINDER_DAY_OPTIONS}
      placeholder="Select day offset"
      sheetSubtitle="Choose how many days before the event this reminder should fire."
      sheetTitle="Days before"
      value={daysBefore === null ? '' : String(daysBefore)}
    />
  );
}

function parseDaysBefore(value: string) {
  if (!/^\d+$/.test(value.trim())) {
    return null;
  }

  const parsed = Number.parseInt(value, 10);
  if (parsed < 0 || parsed > 365) {
    return null;
  }

  return parsed;
}

function formatDaysBeforeLabel(daysBefore: number) {
  if (daysBefore === 0) {
    return 'Same day';
  }

  return `${daysBefore} day${daysBefore === 1 ? '' : 's'} before`;
}
