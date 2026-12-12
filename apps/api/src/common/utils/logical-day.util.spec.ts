import {
  computeCheckpointAt,
  getLogicalDateKey,
  getLogicalDayStart,
  isFromPreviousLogicalDay,
} from './logical-day.util';

describe('LogicalDayUtil (configurable cutoff hour)', () => {
  it('treats 01:30 AM in Africa/Cairo as still part of the prior Logical Day', () => {
    const now = new Date('2026-12-05T01:30:00+02:00');
    const lastTouched = new Date('2026-12-04T22:15:00+02:00');

    const start = getLogicalDayStart(now, 'Africa/Cairo');
    expect(start.toISOString()).toBe(new Date('2026-12-04T04:00:00+02:00').toISOString());
    expect(isFromPreviousLogicalDay(lastTouched, now, 'Africa/Cairo')).toBe(false);
  });

  it('marks tasks last touched before 04:00 AM as stale once past 04:00 AM', () => {
    const now = new Date('2026-12-05T08:00:00+02:00');
    const lastTouched = new Date('2026-12-05T02:00:00+02:00');

    const start = getLogicalDayStart(now, 'Africa/Cairo');
    expect(start.toISOString()).toBe(new Date('2026-12-05T04:00:00+02:00').toISOString());
    expect(isFromPreviousLogicalDay(lastTouched, now, 'Africa/Cairo')).toBe(true);
  });

  it('supports custom startHour (e.g. 6 AM) for late-night ADHD schedules', () => {
    const beforeSixAm = new Date('2026-12-05T05:15:00+02:00');
    const afterSixAm = new Date('2026-12-05T06:15:00+02:00');

    expect(getLogicalDateKey(beforeSixAm, 'Africa/Cairo', 6)).toBe('2026-12-04');
    expect(getLogicalDateKey(afterSixAm, 'Africa/Cairo', 6)).toBe('2026-12-05');
  });

  it('computes checkpointAt 36 hours before dueAt', () => {
    const due = new Date('2026-12-10T18:00:00Z');
    const checkpoint = computeCheckpointAt(due);

    expect(checkpoint?.toISOString()).toBe('2026-12-09T06:00:00.000Z');
    expect(computeCheckpointAt(null)).toBeNull();
  });

  it('returns consistent YYYY-MM-DD Logical Date keys across 4:00 AM rollover', () => {
    const beforeFourAm = new Date('2026-12-05T02:30:00+02:00');
    const afterFourAm = new Date('2026-12-05T06:15:00+02:00');

    expect(getLogicalDateKey(beforeFourAm, 'Africa/Cairo')).toBe('2026-12-04');
    expect(getLogicalDateKey(afterFourAm, 'Africa/Cairo')).toBe('2026-12-05');
  });
});
