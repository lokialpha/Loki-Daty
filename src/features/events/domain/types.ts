export type EventType = 'birthday' | 'anniversary' | 'custom';
export type Recurrence = 'yearly' | 'monthly';
export type CounterStyle =
  | 'auto'
  | 'ymd_hms'
  | 'ymd'
  | 'dhms'
  | 'total_days'
  | 'hidden';
export type HomeBucket = 'today' | 'this_week' | 'this_month' | 'upcoming';
export type LeapDayPolicy = 'march_1' | 'feb_28';
export type PermissionStatus = 'undetermined' | 'granted' | 'denied';
export type AppearancePreference = 'system' | 'light' | 'dark';

export type ReminderPreset = {
  daysBefore: number;
  timeLocal: string;
  sortOrder: number;
};

export type ReminderPresetDraft = {
  daysBefore: string;
  timeLocal: string;
};

export type EventRecord = {
  id: string;
  type: EventType;
  title: string;
  relation: string | null;
  profileImageUri: string | null;
  anchorDate: string;
  recurrence: Recurrence;
  counterStyle: CounterStyle;
  notes: string | null;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ReminderRecord = {
  id: string;
  eventId: string;
  enabled: boolean;
  daysBefore: number;
  timeLocal: string;
  notificationId: string | null;
  sortOrder: number;
  updatedAt: string;
};

export type SettingsRecord = {
  id: string;
  defaultReminderTime: string;
  defaultRemindersEnabled: boolean;
  defaultReminderPresets: ReminderPreset[];
  leapDayPolicy: LeapDayPolicy;
  notificationPermissionStatus: PermissionStatus;
  appearancePreference: AppearancePreference;
};

export type EventComputedValues = {
  nextOccurrenceDate: string;
  previousOccurrenceDate: string | null;
  daysUntil: number;
  daysSinceLastOccurrence: number;
  turningAge: number | null;
  anniversaryYearCount: number | null;
  anniversaryMonthCount: number | null;
  homeBucket: HomeBucket;
};

export type EventFormValues = {
  title: string;
  relation: string;
  type: EventType;
  anchorDate: string;
  notes: string;
  repeatMonthly: boolean;
  remindersEnabled: boolean;
  reminderPresets: ReminderPresetDraft[];
  counterStyle: CounterStyle;
};

export type EventFormData = Omit<EventFormValues, 'reminderPresets'> & {
  reminderPresets: ReminderPreset[];
};

export type EventListItem = {
  id: string;
  title: string;
  relation: string | null;
  profileImageUri: string | null;
  type: EventType;
  anchorDate: string;
  recurrence: Recurrence;
  counterStyle: CounterStyle;
  notes: string | null;
  isArchived: boolean;
  remindersEnabled: boolean;
  reminderCount: number;
  computed: EventComputedValues;
};

export type EventDetailRecord = {
  event: EventRecord;
  reminders: ReminderRecord[];
  remindersEnabled: boolean;
  computed: EventComputedValues;
};
