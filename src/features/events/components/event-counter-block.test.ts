import { describe, it } from 'node:test';

import assert from 'node:assert/strict';

import { getCounterPresentation } from '../../../lib/dates/event-metrics';

describe('EventCounterBlock presentation contract', () => {
  it('renders hidden style as null-equivalent', () => {
    const presentation = getCounterPresentation(
      {
        type: 'anniversary',
        anchorDate: '2022-01-07',
        counterStyle: 'hidden',
      },
      new Date(2026, 7, 9, 12, 0, 0)
    );

    assert.equal(presentation.style, 'hidden');
    assert.equal(presentation.primaryLine, null);
    assert.equal(presentation.secondaryLine, null);
  });

  it('renders ymd_hms as two lines', () => {
    const presentation = getCounterPresentation(
      {
        type: 'anniversary',
        anchorDate: '2022-01-07',
        counterStyle: 'ymd_hms',
      },
      new Date(2026, 7, 9, 4, 33, 12)
    );

    assert.equal(presentation.style, 'ymd_hms');
    assert.equal(presentation.primaryLine, '4 Years · 7 Months · 2 Days');
    assert.equal(presentation.secondaryLine, '4 Hours · 33 Minutes · 12 Seconds');
    assert.equal(presentation.needsTicker, true);
  });

  it('renders ymd as one line', () => {
    const presentation = getCounterPresentation(
      {
        type: 'anniversary',
        anchorDate: '2022-01-07',
        counterStyle: 'ymd',
      },
      new Date(2026, 7, 9, 4, 33, 12)
    );

    assert.equal(presentation.style, 'ymd');
    assert.equal(presentation.primaryLine, '4 Years · 7 Months · 2 Days');
    assert.equal(presentation.secondaryLine, null);
    assert.equal(presentation.needsTicker, false);
  });

  it('renders total_days as one line', () => {
    const presentation = getCounterPresentation(
      {
        type: 'anniversary',
        anchorDate: '2022-01-07',
        counterStyle: 'total_days',
      },
      new Date(2026, 7, 9, 12, 0, 0)
    );

    assert.equal(presentation.style, 'total_days');
    assert.equal(presentation.primaryLine, '1,675 Days');
    assert.equal(presentation.secondaryLine, null);
    assert.equal(presentation.needsTicker, false);
  });

  it('renders dhms as one line for short custom', () => {
    const presentation = getCounterPresentation(
      {
        type: 'custom',
        anchorDate: '2026-08-01',
        counterStyle: 'dhms',
      },
      new Date(2026, 7, 9, 4, 33, 12)
    );

    assert.equal(presentation.style, 'dhms');
    assert.equal(presentation.secondaryLine, null);
    assert.equal(presentation.needsTicker, true);
  });

  it('omits zero units for ymd_hms', () => {
    const presentation = getCounterPresentation(
      {
        type: 'custom',
        anchorDate: '2026-07-09',
        counterStyle: 'ymd_hms',
      },
      new Date(2026, 7, 9, 4, 33, 12)
    );

    assert.equal(presentation.primaryLine, '1 Month');
    assert.equal(presentation.secondaryLine, '4 Hours · 33 Minutes · 12 Seconds');
  });

  it('uses singular and plural labels correctly', () => {
    const one = getCounterPresentation(
      {
        type: 'custom',
        anchorDate: '2026-07-08',
        counterStyle: 'ymd',
      },
      new Date(2026, 6, 9, 12, 0, 0)
    );

    const many = getCounterPresentation(
      {
        type: 'custom',
        anchorDate: '2026-07-05',
        counterStyle: 'ymd',
      },
      new Date(2026, 6, 9, 12, 0, 0)
    );

    assert.equal(one.primaryLine, '1 Day');
    assert.equal(many.primaryLine, '4 Days');
  });

  it('keeps anniversary/birthday elapsed and custom future remaining', () => {
    const anniversary = getCounterPresentation(
      { type: 'anniversary', anchorDate: '2022-01-07', counterStyle: 'auto' },
      new Date(2026, 7, 9, 12, 0, 0)
    );
    const birthday = getCounterPresentation(
      { type: 'birthday', anchorDate: '2000-01-07', counterStyle: 'auto' },
      new Date(2026, 7, 9, 12, 0, 0)
    );
    const pastCustom = getCounterPresentation(
      { type: 'custom', anchorDate: '2022-01-07', counterStyle: 'auto' },
      new Date(2026, 7, 9, 12, 0, 0)
    );
    const futureCustom = getCounterPresentation(
      { type: 'custom', anchorDate: '2026-12-25', counterStyle: 'auto' },
      new Date(2026, 7, 9, 12, 0, 0)
    );

    assert.equal(anniversary.direction, 'elapsed');
    assert.equal(birthday.direction, 'elapsed');
    assert.equal(pastCustom.direction, 'elapsed');
    assert.equal(futureCustom.direction, 'remaining');
  });
});
