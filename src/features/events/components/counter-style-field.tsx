import type { CounterStyle } from '../domain/types';
import { COUNTER_STYLE_OPTIONS } from '../forms/event-form-config';
import { PickerSheetField } from './picker-sheet-field';

type CounterStyleFieldProps = {
  value: CounterStyle;
  onChange: (value: CounterStyle) => void;
};

export function CounterStyleField({ value, onChange }: CounterStyleFieldProps) {
  return (
    <PickerSheetField
      onChange={(next) => onChange(next as CounterStyle)}
      options={[...COUNTER_STYLE_OPTIONS]}
      placeholder="Select counter display"
      sheetSubtitle="Choose how the live counter appears on Home and Detail. Auto picks the best fit for the event type and date."
      sheetTitle="Counter display"
      value={value}
    />
  );
}
