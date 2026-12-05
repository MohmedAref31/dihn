import {
  GoalDto,
  MicroStepDto,
  NightBriefDto,
  ParkedCaptureDto,
  RecurringStepDto,
  SavePointDto,
  TaskDto,
} from '@adhd-sec-brain/shared';
import {
  GoalEntity,
  GoalRecurringStepEntity,
  NightBriefEntity,
  ParkedCaptureEntity,
  SavePointEntity,
  TaskEntity,
  TaskMicroStepEntity,
} from '../../database/entities/index';

export function toMicroStepDto(step: TaskMicroStepEntity): MicroStepDto {
  return {
    id: step.id,
    taskId: step.taskId,
    kind: step.kind,
    label: step.label,
    isDone: step.isDone,
    position: step.position,
  };
}

export function toSavePointDto(
  sp: SavePointEntity,
  taskTitle: string,
): SavePointDto {
  return {
    id: sp.id,
    taskId: sp.taskId,
    taskTitle,
    recapText: sp.recapText,
    nextTwoMinStep: sp.nextTwoMinStep,
    createdAt: sp.createdAt.toISOString(),
  };
}

export function toRecurringStepDto(
  step: GoalRecurringStepEntity,
  todayLogicalDate?: string,
): RecurringStepDto {
  return {
    id: step.id,
    goalId: step.goalId,
    title: step.title,
    entryStep: step.entryStep,
    estimatedMinutes: step.estimatedMinutes,
    cadence: step.cadence,
    isActive: step.isActive,
    completedToday: Boolean(
      todayLogicalDate && step.lastCompletedLogicalDate === todayLogicalDate,
    ),
    createdAt: step.createdAt.toISOString(),
  };
}

export function toGoalDto(
  goal: GoalEntity,
  openTasksCount = 0,
  recurringSteps: RecurringStepDto[] = [],
): GoalDto {
  return {
    id: goal.id,
    title: goal.title,
    horizon: goal.horizon,
    status: goal.status,
    targetAt: goal.targetAt ? goal.targetAt.toISOString() : null,
    checkpointAt: goal.checkpointAt ? goal.checkpointAt.toISOString() : null,
    completedStepsCount: goal.completedStepsCount,
    openTasksCount,
    recurringSteps,
    createdAt: goal.createdAt.toISOString(),
  };
}

export function toParkedCaptureDto(
  capture: ParkedCaptureEntity,
): ParkedCaptureDto {
  return {
    id: capture.id,
    title: capture.title,
    url: capture.url ?? null,
    promotedTaskId: capture.promotedTaskId,
    createdAt: capture.createdAt.toISOString(),
  };
}

export function toNightBriefDto(brief: NightBriefEntity): NightBriefDto {
  return {
    id: brief.id,
    targetLogicalDate: brief.targetLogicalDate,
    taskId: brief.taskId ?? null,
    firstMoveTitle: brief.firstMoveTitle,
    morningEnergy: brief.morningEnergy,
    appliedAt: brief.appliedAt ? brief.appliedAt.toISOString() : null,
    createdAt: brief.createdAt.toISOString(),
  };
}

export function toTaskDto(
  task: TaskEntity,
  options?: {
    goalTitle?: string | null;
    wrapUpSteps?: TaskMicroStepEntity[];
    latestSavePoint?: SavePointEntity | null;
  },
): TaskDto {
  const wrapUpSteps = (options?.wrapUpSteps ?? task.microSteps ?? [])
    .slice()
    .sort((a, b) => a.position - b.position)
    .map(toMicroStepDto);

  const latestSp = options?.latestSavePoint ?? null;

  return {
    id: task.id,
    goalId: task.goalId,
    goalTitle: options?.goalTitle ?? task.goal?.title ?? null,
    recurringStepId: task.recurringStepId ?? null,
    isRecurring: Boolean(task.recurringStepId),
    title: task.title,
    bucket: task.bucket,
    entryStep: task.entryStep,
    estimatedMinutes: task.estimatedMinutes,
    dueAt: task.dueAt ? task.dueAt.toISOString() : null,
    checkpointAt: task.checkpointAt ? task.checkpointAt.toISOString() : null,
    sortOrder: task.sortOrder,
    lastTouchedAt: task.lastTouchedAt.toISOString(),
    completedAt: task.completedAt ? task.completedAt.toISOString() : null,
    createdAt: task.createdAt.toISOString(),
    wrapUpSteps,
    latestSavePoint: latestSp ? toSavePointDto(latestSp, task.title) : null,
  };
}
