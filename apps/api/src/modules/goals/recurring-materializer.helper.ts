import { RecurrenceCadence, TaskBucket } from '@adhd-sec-brain/shared';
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
): boolean {
  if (cadence === RecurrenceCadence.DAILY) return true;
  // Middle East / Egypt standard workweek: Sunday (0) through Thursday (4)
  const dow = getLogicalDayOfWeek(now, timezone);
  return dow >= 0 && dow <= 4;
}

export async function spawnTaskForRecurringStep(
  manager: EntityManager,
  workspaceId: string,
  step: GoalRecurringStepEntity,
  now: Date,
  timezone: string,
): Promise<TaskEntity | null> {
  const todayKey = getLogicalDateKey(now, timezone);
  if (!step.isActive || step.lastSpawnedLogicalDate === todayKey) {
    return null;
  }
  if (!doesCadenceMatchDay(step.cadence, now, timezone)) {
    return null;
  }

  const taskRepo = manager.getRepository(TaskEntity);
  const stepRepo = manager.getRepository(GoalRecurringStepEntity);

  const bucket = await resolveNextFocusBucket(manager, workspaceId);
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
      sortOrder: Number(maxSortRow?.max ?? 0) + 1,
      lastTouchedAt: now,
    }),
  );

  step.lastSpawnedLogicalDate = todayKey;
  await stepRepo.save(step);

  return task;
}
