import {
  DEFAULT_DOPAMINE_MENU,
  EnergyState,
  MAX_DEFAULT_FOCUS_MINUTES,
  MAX_FOCUS_CAP,
  MAX_SPOTLIGHT_GOALS_CAP,
  MIN_DEFAULT_FOCUS_MINUTES,
  MIN_FOCUS_CAP,
  MIN_SPOTLIGHT_GOALS_CAP,
  PrayerCalcMethod,
} from '@adhd-sec-brain/shared';
import { Repository } from 'typeorm';
import { WorkspaceEntity } from '../../database/entities/index';
import { WorkspaceService } from './workspace.service';

describe('WorkspaceService (Focus Profile & Live Energy)', () => {
  const baseWorkspace = (): WorkspaceEntity =>
    ({
      id: 'ws-1',
      name: 'Test',
      defaultLocale: 'ar',
      timezone: 'Africa/Cairo',
      maxTodayCap: 3,
      maxSpotlightGoals: 3,
      defaultFocusMinutes: 25,
      logicalDayStartHour: 4,
      dopamineMenu: [...DEFAULT_DOPAMINE_MENU],
      currentEnergy: EnergyState.STEADY,
      currentEnergyLogicalDate: null,
      currentEnergyUpdatedAt: null,
      prayerPresetEnabled: true,
      prayerCityKey: null,
      prayerLat: null,
      prayerLng: null,
      prayerCalcMethod: null,
      prayerBufferMinutes: 5,
    }) as WorkspaceEntity;

  it('clamps Focus Cap (2–4), Spotlight Goals (1–10), defaultFocusMinutes (1–180), and trims dopamineMenu', async () => {
    const entity = baseWorkspace();
    const repo = {
      findOne: jest.fn().mockResolvedValue(entity),
      save: jest.fn().mockImplementation(async (w: WorkspaceEntity) => w),
    } as unknown as Repository<WorkspaceEntity>;

    const service = new WorkspaceService(repo);
    const updated = await service.updateProfile('ws-1', 'Africa/Cairo', {
      maxTodayCap: 10,
      maxSpotlightGoals: 0,
      defaultFocusMinutes: 0,
      dopamineMenu: ['  شرب الماء  ', '   ', 'مشي قصير'],
    });

    expect(updated.maxTodayCap).toBe(MAX_FOCUS_CAP);
    expect(updated.maxSpotlightGoals).toBe(MIN_SPOTLIGHT_GOALS_CAP);
    expect(updated.defaultFocusMinutes).toBe(MIN_DEFAULT_FOCUS_MINUTES);
    expect(updated.dopamineMenu).toEqual(['شرب الماء', 'مشي قصير']);

    const updatedHigh = await service.updateProfile('ws-1', 'Africa/Cairo', {
      maxTodayCap: 0,
      maxSpotlightGoals: 25,
      defaultFocusMinutes: 300,
      prayerPresetEnabled: true,
      prayerCityKey: 'riyadh',
      prayerLat: 24.7136,
      prayerLng: 46.6753,
      prayerCalcMethod: PrayerCalcMethod.UMM_AL_QURA,
      prayerBufferMinutes: 10,
    });
    expect(updatedHigh.maxTodayCap).toBe(MIN_FOCUS_CAP);
    expect(updatedHigh.maxSpotlightGoals).toBe(MAX_SPOTLIGHT_GOALS_CAP);
    expect(updatedHigh.defaultFocusMinutes).toBe(MAX_DEFAULT_FOCUS_MINUTES);
    expect(updatedHigh.prayerCityKey).toBe('riyadh');
    expect(updatedHigh.prayerCalcMethod).toBe(PrayerCalcMethod.UMM_AL_QURA);
    expect(updatedHigh.prayerBufferMinutes).toBe(10);
  });

  it('updates live energy along with logical date and timestamp', async () => {
    const entity = baseWorkspace();
    const repo = {
      findOne: jest.fn().mockResolvedValue(entity),
      save: jest.fn().mockImplementation(async (w: WorkspaceEntity) => w),
    } as unknown as Repository<WorkspaceEntity>;

    const service = new WorkspaceService(repo);
    const res = await service.setLiveEnergy('ws-1', 'Africa/Cairo', EnergyState.HEAVY);

    expect(res.currentEnergy).toBe(EnergyState.HEAVY);
    expect(res.currentEnergyUpdatedAt).not.toBeNull();
    expect(entity.currentEnergyLogicalDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
