import {
  FOCUS_CAP_TOTAL,
  LOGICAL_DAY_START_HOUR,
  RecurrenceCadence,
  TaskBucket,
  TaskEnergyCost,
  WorkweekPreset,
} from '@adhd-sec-brain/shared';
import { EntityManager } from 'typeorm';
import { resolveNextFocusBucket } from '../../common/utils/focus-cap.util';
import {
  getLogicalDateKey,
  getLogicalDayOfWeek,
} from '../../common/utils/logical-day.util';
import {
  GoalRecurringStepEntity,
  TaskEntity,
} from '../../database/entities/index';

export function doesCadenceMatchDay(
  cadence: RecurrenceCadence,
  now: Date,
  timezone: string,
  workweekPreset = WorkweekPreset.SUN_THU,
  startHour = LOGICAL_DAY_START_HOUR,
): boolean {
  if (cadence === RecurrenceCadence.DAILY) return true;
  const dow = getLogicalDayOfWeek(now, timezone, startHour);
  if (workweekPreset === WorkweekPreset.MON_FRI) {
    return dow >= 1 && dow <= 5;
  }
  // Middle East / Egypt standard workweek: Sunday (0) through Thursday (4)
  return dow >= 0 && dow <= 4;
}

export async function spawnTaskForRecurringStep(
  manager: EntityManager,
  workspaceId: string,
  step: GoalRecurringStepEntity,
  now: Date,
  timezone: string,
  options?: {
    workweekPreset?: WorkweekPreset;
    startHour?: number;
    maxTodayCap?: number;
  },
): Promise<TaskEntity | null> {
  const startHour = options?.startHour ?? LOGICAL_DAY_START_HOUR;
  const workweekPreset = options?.workweekPreset ?? WorkweekPreset.SUN_THU;
  const maxTodayCap = options?.maxTodayCap ?? FOCUS_CAP_TOTAL;

  const todayKey = getLogicalDateKey(now, timezone, startHour);
  if (!step.isActive || step.lastSpawnedLogicalDate === todayKey) {
    return null;
  }
  if (!doesCadenceMatchDay(step.cadence, now, timezone, workweekPreset, startHour)) {
    return null;
  }

  const taskRepo = manager.getRepository(TaskEntity);
  const stepRepo = manager.getRepository(GoalRecurringStepEntity);

  const bucket = await resolveNextFocusBucket(manager, workspaceId, maxTodayCap);
  const maxSortRow = await taskRepo
    .createQueryBuilder('t')
    .select('COALESCE(MAX(t.sort_order), 0)', 'max')
    .where('t.workspace_id = :workspaceId AND t.bucket = :bucket', {
      workspaceId,
      bucket,
    })
    .getRawOne<{ max: string }>();

  const task = await taskRepo.save(
    taskRepo.create({
      workspaceId,
      goalId: step.goalId,
      recurringStepId: step.id,
      recurringLogicalDate: todayKey,
      title: step.title,
      bucket,
      entryStep: step.entryStep,
      estimatedMinutes: step.estimatedMinutes,
      energyCost: step.estimatedMinutes <= 10 ? TaskEnergyCost.LOW : TaskEnergyCost.MEDIUM,
      sortOrder: Number(maxSortRow?.max ?? 0) + 1,
      lastTouchedAt: now,
    }),
  );

  step.lastSpawnedLogicalDate = todayKey;
  await stepRepo.save(step);

  return task;
}
