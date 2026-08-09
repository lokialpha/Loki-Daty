export const EVENT_TYPE_OPTIONS = [
  { value: 'birthday', label: 'Birthday' },
  { value: 'anniversary', label: 'Anniversary' },
  { value: 'custom', label: 'Custom' },
] as const;

export const COUNTER_STYLE_OPTIONS = [
  { value: 'auto', label: 'Auto' },
  { value: 'ymd_hms', label: 'Years · Months · Days · Hours · Minutes · Seconds' },
  { value: 'ymd', label: 'Years · Months · Days' },
  { value: 'dhms', label: 'Days · Hours · Minutes · Seconds' },
  { value: 'total_days', label: 'Total Days' },
  { value: 'hidden', label: 'Hidden' },
] as const;

export const EVENT_FORM_FIELDS = [
  'title',
  'event type',
  'anchor date',
  'notes',
  'counter display',
  'reminder enabled',
  'default reminder presets',
];
