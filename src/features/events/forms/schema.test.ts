import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { CounterStyle, EventFormValues } from '../domain/types';
import { validateEventFormValues } from './schema';

function buildValidValues(counterStyle: CounterStyle): EventFormValues {
  return {
    title: 'Test Event',
    relation: '',
    type: 'anniversary',
    anchorDate: '2022-01-07',
    notes: '',
    repeatMonthly: false,
    counterStyle,
    remindersEnabled: false,
    reminderPresets: [],
  };
}

describe('eventFormSchema counterStyle validation', () => {
  it('accepts all valid counter styles', () => {
    const validStyles: CounterStyle[] = ['auto', 'ymd_hms', 'ymd', 'dhms', 'total_days', 'hidden'];

    for (const style of validStyles) {
      const result = validateEventFormValues(buildValidValues(style));
      assert.equal(result.success, true, `expected ${style} to be valid`);
    }
  });

  it('rejects an invalid counter style', () => {
    const result = validateEventFormValues(buildValidValues('invalid' as unknown as CounterStyle));
    assert.equal(result.success, false);
  });

  it('rejects a missing counter style', () => {
    const values = buildValidValues('auto');
    const result = validateEventFormValues({ ...values, counterStyle: undefined } as unknown as EventFormValues);
    assert.equal(result.success, false);
  });
});
