import {
  computeNextPrayerAnchor,
  FocusSessionMode,
  FocusSessionStatus,
  inferDefaultPrayerLocationFromTimezone,
  PrayerCalcMethod,
} from '@adhd-sec-brain/shared';
import { DataSource, Repository } from 'typeorm';
import {
  FocusSessionEntity,
  GoalEntity,
  TaskEntity,
  WorkspaceEntity,
} from '../../database/entities/index';
import { FocusSessionsService } from './focus-sessions.service';

describe('Prayer Anchor calculation & live session adjustment', () => {
  it('computes the next obligatory prayer and excludes sunrise', () => {
    const cairo = inferDefaultPrayerLocationFromTimezone('Africa/Cairo');
    expect(cairo.key).toBe('cairo');
    expect(cairo.method).toBe(PrayerCalcMethod.EGYPTIAN);

    // 03:30 UTC (~05:30 Cairo in winter) is just after Fajr -> should jump to Dhuhr (never Sunrise)
    const afterFajr = new Date('2026-12-29T03:30:00.000Z');
    const anchor = computeNextPrayerAnchor(afterFajr, {
      lat: cairo.lat,
      lng: cairo.lng,
      method: cairo.method,
      bufferMinutes: 5,
    });

    expect(anchor).not.toBeNull();
    expect(anchor!.prayerKey).toBe('dhuhr');
    expect(anchor!.anchorLabel).toBe('صلاة الظهر');
    expect(anchor!.skippedImminentPrayerNameAr).toBeNull();
  });

  it('rolls forward to the following prayer when remaining time after buffer is under 60s', () => {
    const cairo = inferDefaultPrayerLocationFromTimezone('Africa/Cairo');
    const probe = computeNextPrayerAnchor(new Date('2026-12-29T09:00:00.000Z'), {
      lat: cairo.lat,
      lng: cairo.lng,
      method: cairo.method,
      bufferMinutes: 0,
    });
    expect(probe?.prayerKey).toBe('dhuhr');

    const imminent = new Date(new Date(probe!.adhanAtIso).getTime() - 3 * 60_000);
    const rolled = computeNextPrayerAnchor(imminent, {
      lat: cairo.lat,
      lng: cairo.lng,
      method: cairo.method,
      bufferMinutes: 5,
    });

    expect(rolled).not.toBeNull();
    expect(rolled!.prayerKey).toBe('asr');
    expect(rolled!.skippedImminentPrayerNameAr).toBe('الظهر');
  });

  it('preserves wall-clock targetEndAt on resume and detaches anchor with 60s floor on negative extend', async () => {
    const targetEndAt = new Date(Date.now() + 20 * 60_000);
    const pausedAt = new Date(Date.now() - 2 * 60_000);
    const startedAt = new Date(Date.now() - 10 * 60_000);

    const session = {
      id: 'sess-anchor',
      workspaceId: 'ws-1',
      taskId: null,
      goalId: null,
      mode: FocusSessionMode.TIMED,
      status: FocusSessionStatus.PAUSED,
      plannedSeconds: 1800,
      actualSeconds: 0,
      totalPausedSeconds: 0,
      startedAt,
      pausedAt,
      endedAt: null,
      targetEndAt,
      anchorLabel: 'صلاة العصر',
    } as FocusSessionEntity;

    const sessionRepo = {
      findOne: jest.fn().mockResolvedValue(session),
      save: jest.fn().mockImplementation(async (s: FocusSessionEntity) => s),
    } as unknown as Repository<FocusSessionEntity>;

    const service = new FocusSessionsService(
      {} as Repository<WorkspaceEntity>,
      sessionRepo,
      {} as Repository<TaskEntity>,
      {} as Repository<GoalEntity>,
      {} as DataSource,
    );

    const resumed = await service.resume('ws-1', 'sess-anchor');
    expect(resumed.targetEndAt).toBe(targetEndAt.toISOString());
    expect(resumed.totalPausedSeconds).toBeGreaterThanOrEqual(119);

    const shortened = await service.extend('ws-1', 'sess-anchor', {
      addSeconds: -7200,
    });
    expect(shortened.targetEndAt).toBeNull();
    expect(shortened.anchorLabel).toBeNull();
    expect(shortened.plannedSeconds).toBeGreaterThanOrEqual(
      shortened.actualSeconds + 58,
    );
  });
});
