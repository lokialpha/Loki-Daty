import type { HomeBucket } from '../features/events/domain/types';

export const HOME_BUCKETS: Array<{
  key: HomeBucket;
  label: string;
  description: string;
}> = [
  {
    key: 'today',
    label: 'Today',
    description: 'Events whose next occurrence matches the device date.',
  },
  {
    key: 'this_week',
    label: 'This Week',
    description: 'Upcoming dates in the next seven days, excluding anything already shown in Today.',
  },
  {
    key: 'this_month',
    label: 'This Month',
    description: 'Events later in the current calendar month, excluding Today and This Week.',
  },
  {
    key: 'upcoming',
    label: 'Upcoming',
    description: 'The remaining future dates beyond the current month window.',
  },
];
