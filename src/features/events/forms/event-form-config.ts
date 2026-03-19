export const EVENT_TYPE_OPTIONS = [
  { value: 'birthday', label: 'Birthday' },
  { value: 'anniversary', label: 'Anniversary' },
  { value: 'custom', label: 'Custom' },
] as const;

export const EVENT_FORM_FIELDS = [
  'title',
  'event type',
  'anchor date',
  'notes',
  'reminder enabled',
  'default reminder presets',
];
