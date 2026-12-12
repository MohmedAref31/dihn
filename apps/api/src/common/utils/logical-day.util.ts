import {
  CHECKPOINT_LEAD_HOURS,
  LOGICAL_DAY_START_HOUR,
} from '@adhd-sec-brain/shared';

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(date);
  const map = new Map(parts.map((p) => [p.type, Number(p.value)]));
  return {
    year: map.get('year') ?? date.getUTCFullYear(),
    month: map.get('month') ?? date.getUTCMonth() + 1,
    day: map.get('day') ?? date.getUTCDate(),
    hour: map.get('hour') ?? date.getUTCHours(),
    minute: map.get('minute') ?? date.getUTCMinutes(),
    second: map.get('second') ?? date.getUTCSeconds(),
  };
}

function zonedWallClockToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  timeZone: string,
): Date {
  const utcGuess = Date.UTC(year, month - 1, day, hour, 0, 0, 0);
  const zonedAtGuess = getZonedParts(new Date(utcGuess), timeZone);
  const zonedWallAsUtc = Date.UTC(
    zonedAtGuess.year,
    zonedAtGuess.month - 1,
    zonedAtGuess.day,
    zonedAtGuess.hour,
    zonedAtGuess.minute,
    zonedAtGuess.second,
    0,
  );
  const offsetMs = zonedWallAsUtc - utcGuess;
  return new Date(utcGuess - offsetMs);
}

export function getLocalHour(date: Date, timeZone: string): number {
  return getZonedParts(date, timeZone).hour;
}

export function getLogicalDayStart(
  now: Date,
  timeZone: string,
  startHour = LOGICAL_DAY_START_HOUR,
): Date {
  const parts = getZonedParts(now, timeZone);
  const baseDate = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  if (parts.hour < startHour) {
    baseDate.setUTCDate(baseDate.getUTCDate() - 1);
  }
  return zonedWallClockToUtc(
    baseDate.getUTCFullYear(),
    baseDate.getUTCMonth() + 1,
    baseDate.getUTCDate(),
    startHour,
    timeZone,
  );
}

export function getLogicalDateKey(
  now: Date,
  timeZone: string,
  startHour = LOGICAL_DAY_START_HOUR,
): string {
  const parts = getZonedParts(now, timeZone);
  const baseDate = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  if (parts.hour < startHour) {
    baseDate.setUTCDate(baseDate.getUTCDate() - 1);
  }
  const y = baseDate.getUTCFullYear();
  const m = String(baseDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(baseDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getNextLogicalDateKey(
  now: Date,
  timeZone: string,
  startHour = LOGICAL_DAY_START_HOUR,
): string {
  const parts = getZonedParts(now, timeZone);
  const baseDate = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  if (parts.hour < startHour) {
    baseDate.setUTCDate(baseDate.getUTCDate() - 1);
  }
  baseDate.setUTCDate(baseDate.getUTCDate() + 1);
  const y = baseDate.getUTCFullYear();
  const m = String(baseDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(baseDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLogicalDayOfWeek(
  now: Date,
  timeZone: string,
  startHour = LOGICAL_DAY_START_HOUR,
): number {
  const parts = getZonedParts(now, timeZone);
  const baseDate = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  if (parts.hour < startHour) {
    baseDate.setUTCDate(baseDate.getUTCDate() - 1);
  }
  return baseDate.getUTCDay();
}

export function isFromPreviousLogicalDay(
  lastTouchedAt: Date,
  now: Date,
  timeZone: string,
  startHour = LOGICAL_DAY_START_HOUR,
): boolean {
  const logicalStart = getLogicalDayStart(now, timeZone, startHour);
  return lastTouchedAt.getTime() < logicalStart.getTime();
}

export function computeCheckpointAt(dueAt: Date | null): Date | null {
  if (!dueAt) return null;
  return new Date(dueAt.getTime() - CHECKPOINT_LEAD_HOURS * 60 * 60 * 1000);
}
