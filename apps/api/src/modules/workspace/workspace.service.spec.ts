import {
  DEFAULT_DOPAMINE_MENU,
  EnergyState,
  MAX_FOCUS_CAP,
  MAX_SPOTLIGHT_GOALS_CAP,
  MIN_FOCUS_CAP,
  MIN_SPOTLIGHT_GOALS_CAP,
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
      logicalDayStartHour: 4,
      dopamineMenu: [...DEFAULT_DOPAMINE_MENU],
      currentEnergy: EnergyState.STEADY,
      currentEnergyLogicalDate: null,
      currentEnergyUpdatedAt: null,
    }) as WorkspaceEntity;

  it('clamps maxTodayCap and maxSpotlightGoals to safe ADHD bounds (2–4) and trims dopamineMenu', async () => {
    const entity = baseWorkspace();
    const repo = {
      findOne: jest.fn().mockResolvedValue(entity),
      save: jest.fn().mockImplementation(async (w: WorkspaceEntity) => w),
    } as unknown as Repository<WorkspaceEntity>;

    const service = new WorkspaceService(repo);
    const updated = await service.updateProfile('ws-1', 'Africa/Cairo', {
      maxTodayCap: 10,
      maxSpotlightGoals: 1,
      dopamineMenu: ['  شرب الماء  ', '   ', 'مشي قصير'],
    });

    expect(updated.maxTodayCap).toBe(MAX_FOCUS_CAP);
    expect(updated.maxSpotlightGoals).toBe(MIN_SPOTLIGHT_GOALS_CAP);
    expect(updated.dopamineMenu).toEqual(['شرب الماء', 'مشي قصير']);

    const updatedLow = await service.updateProfile('ws-1', 'Africa/Cairo', {
      maxTodayCap: 0,
      maxSpotlightGoals: 9,
    });
    expect(updatedLow.maxTodayCap).toBe(MIN_FOCUS_CAP);
    expect(updatedLow.maxSpotlightGoals).toBe(MAX_SPOTLIGHT_GOALS_CAP);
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
