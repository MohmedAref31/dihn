import { RecurrenceCadence, WorkweekPreset } from '@adhd-sec-brain/shared';
import { doesCadenceMatchDay } from './recurring-materializer.helper';

describe('doesCadenceMatchDay (WorkweekPreset)', () => {
  it('treats Sunday–Thursday as weekdays under SUN_THU preset', () => {
    const sunday = new Date('2026-12-06T12:00:00+02:00'); // Sun
    const thursday = new Date('2026-12-10T12:00:00+02:00'); // Thu
    const friday = new Date('2026-12-11T12:00:00+02:00'); // Fri

    expect(
      doesCadenceMatchDay(
        RecurrenceCadence.WEEKDAYS,
        sunday,
        'Africa/Cairo',
        WorkweekPreset.SUN_THU,
      ),
    ).toBe(true);
    expect(
      doesCadenceMatchDay(
        RecurrenceCadence.WEEKDAYS,
        thursday,
        'Africa/Cairo',
        WorkweekPreset.SUN_THU,
      ),
    ).toBe(true);
    expect(
      doesCadenceMatchDay(
        RecurrenceCadence.WEEKDAYS,
        friday,
        'Africa/Cairo',
        WorkweekPreset.SUN_THU,
      ),
    ).toBe(false);
  });

  it('treats Monday–Friday as weekdays under MON_FRI preset', () => {
    const sunday = new Date('2026-12-06T12:00:00+02:00'); // Sun
    const friday = new Date('2026-12-11T12:00:00+02:00'); // Fri
    const saturday = new Date('2026-12-12T12:00:00+02:00'); // Sat

    expect(
      doesCadenceMatchDay(
        RecurrenceCadence.WEEKDAYS,
        sunday,
        'Africa/Cairo',
        WorkweekPreset.MON_FRI,
      ),
    ).toBe(false);
    expect(
      doesCadenceMatchDay(
        RecurrenceCadence.WEEKDAYS,
        friday,
        'Africa/Cairo',
        WorkweekPreset.MON_FRI,
      ),
    ).toBe(true);
    expect(
      doesCadenceMatchDay(
        RecurrenceCadence.WEEKDAYS,
        saturday,
        'Africa/Cairo',
        WorkweekPreset.MON_FRI,
      ),
    ).toBe(false);
  });
});
