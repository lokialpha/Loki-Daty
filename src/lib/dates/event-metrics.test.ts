import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DEFAULT_COUNTER_STYLE } from './constants';
import {
  formatCalendarDurationLine,
  formatDhmsDurationLine,
  formatTimeDurationLine,
  getCounterPresentation,
  getDurationBreakdownFromAnchor,
  getEventComputedValues,
  getNextOccurrenceDate,
  normalizeCounterStyle,
  resolveCounterDirection,
  resolveCounterStyle,
} from './event-metrics';

function atLocal(year: number, month: number, day: number, hour = 0, minute = 0, second = 0) {
  return new Date(year, month - 1, day, hour, minute, second, 0);
}

describe('getDurationBreakdownFromAnchor', () => {
  it('computes calendar-accurate Y/M/D for Jan 7, 2022 → Aug 9, 2026', () => {
    const breakdown = getDurationBreakdownFromAnchor(
      '2022-01-07',
      atLocal(2026, 8, 9, 0, 0, 0),
      'elapsed'
    );

    assert.equal(breakdown.years, 4);
    assert.equal(breakdown.months, 7);
    assert.equal(breakdown.days, 2);
    assert.equal(breakdown.isFuture, false);
    assert.equal(formatCalendarDurationLine(breakdown), '4 Years · 7 Months · 2 Days');
  });

  it('includes hours, minutes, and seconds from local midnight anchor', () => {
    const breakdown = getDurationBreakdownFromAnchor(
      '2022-01-07',
      atLocal(2026, 8, 9, 4, 33, 12),
      'elapsed'
    );

    assert.equal(breakdown.years, 4);
    assert.equal(breakdown.months, 7);
    assert.equal(breakdown.days, 2);
    assert.equal(breakdown.hours, 4);
    assert.equal(breakdown.minutes, 33);
    assert.equal(breakdown.seconds, 12);
    assert.equal(formatTimeDurationLine(breakdown), '4 Hours · 33 Minutes · 12 Seconds');
  });
});

describe('zero-unit formatting', () => {
  it('omits all zero-valued calendar units', () => {
    assert.equal(
      formatCalendarDurationLine({ years: 4, months: 0, days: 2 }),
      '4 Years · 2 Days'
    );
    assert.equal(
      formatCalendarDurationLine({ years: 0, months: 7, days: 2 }),
      '7 Months · 2 Days'
    );
    assert.equal(formatCalendarDurationLine({ years: 0, months: 0, days: 8 }), '8 Days');
    assert.equal(formatCalendarDurationLine({ years: 0, months: 0, days: 0 }), null);
  });

  it('omits all zero-valued time units', () => {
    assert.equal(
      formatTimeDurationLine({ hours: 0, minutes: 33, seconds: 12 }),
      '33 Minutes · 12 Seconds'
    );
    assert.equal(formatTimeDurationLine({ hours: 0, minutes: 0, seconds: 0 }), null);
    assert.equal(
      formatDhmsDurationLine({ days: 8, hours: 4, minutes: 33, seconds: 12 }),
      '8 Days · 4 Hours · 33 Minutes · 12 Seconds'
    );
  });
});

describe('auto counter direction and style', () => {
  const now = atLocal(2026, 8, 9, 12, 0, 0);

  it('keeps anniversary and birthday elapsed with ymd_hms', () => {
    const anniversary = {
      type: 'anniversary' as const,
      anchorDate: '2022-01-07',
      counterStyle: 'auto' as const,
    };
    const birthday = {
      type: 'birthday' as const,
      anchorDate: '2000-01-07',
      counterStyle: 'auto' as const,
    };

    assert.equal(resolveCounterDirection(anniversary, now), 'elapsed');
    assert.equal(resolveCounterDirection(birthday, now), 'elapsed');
    assert.equal(resolveCounterStyle(anniversary, now), 'ymd_hms');
    assert.equal(resolveCounterStyle(birthday, now), 'ymd_hms');

    const anniversaryPresentation = getCounterPresentation(anniversary, now);
    assert.equal(anniversaryPresentation.originLabel, 'Started');
    assert.equal(anniversaryPresentation.primaryLine, '4 Years · 7 Months · 2 Days');
    assert.equal(anniversaryPresentation.needsTicker, true);

    const birthdayPresentation = getCounterPresentation(birthday, now);
    assert.equal(birthdayPresentation.originLabel, 'Started');
    assert.equal(birthdayPresentation.primaryLine, '26 Years · 7 Months · 2 Days');
  });

  it('uses elapsed ymd_hms for past custom with years', () => {
    const event = {
      type: 'custom' as const,
      anchorDate: '2022-01-07',
      counterStyle: 'auto' as const,
    };

    assert.equal(resolveCounterDirection(event, now), 'elapsed');
    assert.equal(resolveCounterStyle(event, now), 'ymd_hms');
    assert.equal(getCounterPresentation(event, now).originLabel, 'Started');
  });

  it('uses elapsed ymd_hms for past custom with months only', () => {
    const event = {
      type: 'custom' as const,
      anchorDate: '2026-01-07',
      counterStyle: 'auto' as const,
    };

    assert.equal(resolveCounterDirection(event, now), 'elapsed');
    assert.equal(resolveCounterStyle(event, now), 'ymd_hms');
    assert.equal(
      getCounterPresentation(event, now).primaryLine,
      '7 Months · 2 Days'
    );
  });

  it('uses elapsed dhms for short past custom', () => {
    const event = {
      type: 'custom' as const,
      anchorDate: '2026-08-01',
      counterStyle: 'auto' as const,
    };

    assert.equal(resolveCounterDirection(event, now), 'elapsed');
    assert.equal(resolveCounterStyle(event, now), 'dhms');

    const presentation = getCounterPresentation(event, now);
    assert.equal(presentation.originLabel, 'Started');
    assert.match(presentation.primaryLine ?? '', /^8 Days/);
    assert.equal(presentation.secondaryLine, null);
  });

  it('counts down for future custom events', () => {
    const event = {
      type: 'custom' as const,
      anchorDate: '2026-12-25',
      counterStyle: 'auto' as const,
    };

    assert.equal(resolveCounterDirection(event, now), 'remaining');
    assert.equal(resolveCounterStyle(event, now), 'dhms');

    const presentation = getCounterPresentation(event, now);
    assert.equal(presentation.originLabel, 'Starts');
    assert.equal(presentation.direction, 'remaining');
    assert.match(presentation.primaryLine ?? '', /Days/);
  });

  it('uses ymd_hms for future custom events more than a year away', () => {
    const event = {
      type: 'custom' as const,
      anchorDate: '2028-01-07',
      counterStyle: 'auto' as const,
    };

    assert.equal(resolveCounterDirection(event, now), 'remaining');
    assert.equal(resolveCounterStyle(event, now), 'ymd_hms');
    assert.equal(getCounterPresentation(event, now).originLabel, 'Starts');
  });

  it('respects explicit persisted styles', () => {
    const event = {
      type: 'anniversary' as const,
      anchorDate: '2022-01-07',
      counterStyle: 'total_days' as const,
    };

    assert.equal(resolveCounterStyle(event, now), 'total_days');
    const presentation = getCounterPresentation(event, now);
    assert.equal(presentation.needsTicker, false);
    assert.match(presentation.primaryLine ?? '', /Days$/);
  });
});

describe('leap year and recurrence unchanged', () => {
  it('applies leap-day policy for yearly next occurrence', () => {
    const event = {
      anchorDate: '2020-02-29',
      recurrence: 'yearly' as const,
    };

    assert.equal(getNextOccurrenceDate(event, '2026-01-01', 'march_1'), '2026-03-01');
    assert.equal(getNextOccurrenceDate(event, '2026-01-01', 'feb_28'), '2026-02-28');
    assert.equal(getNextOccurrenceDate(event, '2028-01-01', 'march_1'), '2028-02-29');
  });

  it('keeps monthly recurrence clamped and does not overwrite anchor', () => {
    const event = {
      id: 'evt_1',
      type: 'anniversary' as const,
      title: 'Monthly',
      relation: null,
      profileImageUri: null,
      anchorDate: '2024-01-31',
      recurrence: 'monthly' as const,
      counterStyle: DEFAULT_COUNTER_STYLE,
      notes: null,
      isArchived: false,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    };

    assert.equal(getNextOccurrenceDate(event, '2026-02-01'), '2026-02-28');
    const computed = getEventComputedValues(event, '2026-02-01');
    assert.equal(computed.nextOccurrenceDate, '2026-02-28');
    assert.equal(event.anchorDate, '2024-01-31');
  });

  it('counts elapsed duration across Feb 29 anchors using calendar units', () => {
    const breakdown = getDurationBreakdownFromAnchor(
      '2020-02-29',
      atLocal(2026, 8, 9, 0, 0, 0),
      'elapsed'
    );

    assert.equal(breakdown.years, 6);
    assert.equal(breakdown.months, 5);
    // date-fns intervalToDuration from Feb 29 → Aug 9 lands on 12 residual days.
    assert.equal(breakdown.days, 12);
    assert.equal(formatCalendarDurationLine(breakdown), '6 Years · 5 Months · 12 Days');
  });
});

describe('normalizeCounterStyle', () => {
  it('defaults invalid or missing values to auto', () => {
    assert.equal(normalizeCounterStyle(undefined), 'auto');
    assert.equal(normalizeCounterStyle('nope'), 'auto');
    assert.equal(normalizeCounterStyle('ymd'), 'ymd');
  });
});
