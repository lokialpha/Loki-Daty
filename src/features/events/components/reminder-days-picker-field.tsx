import { dayOffset } from '../../../i18n/format';
import { useLanguage } from '../../../i18n/provider';
import { PickerSheetField } from './picker-sheet-field';

type ReminderDaysPickerFieldProps = {
  onChange: (value: string) => void;
  value: string;
};

function buildOptions(language: 'en' | 'my') {
  return Array.from({ length: 366 }, (_, days) => ({
    value: String(days),
    label: dayOffset(days, language),
  }));
}

const dayOptions = { en: buildOptions('en'), my: buildOptions('my') };

export function ReminderDaysPickerField({
  onChange,
  value,
}: ReminderDaysPickerFieldProps) {
  const { language, t } = useLanguage();
  const options = dayOptions[language];
  const daysBefore = parseDaysBefore(value);

  return (
    <PickerSheetField
      onChange={onChange}
      options={options}
      placeholder={t("Select day offset", "ကြိုတင်ရက် ရွေးပါ")}
      sheetSubtitle={t("Choose how many days before the event this reminder should fire.", "ဘယ်နှရက်ကြိုပြီး သတိပေးရမလဲ ရွေးပါ။")}
      sheetTitle={t("Days before", "ကြိုတင်ရက်")}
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
