import {
  BrainDumpHistoryItemDto,
  CoachingTone,
  DEFAULT_DOPAMINE_MENU,
  DEFAULT_EVENING_WIND_DOWN_HOUR,
  DEFAULT_PRAYER_BUFFER_MINUTES,
  EnergyState,
  FocusProfileDto,
  GoalDto,
  LinkedMemoryNoteSummaryDto,
  LOGICAL_DAY_START_HOUR,
  MemoryNoteDto,
  MemoryNoteKind,
  MicroStepDto,
  NightBriefDto,
  RecurringStepDto,
  SavePointDto,
  SensoryTheme,
  SoundscapeType,
  TaskDto,
  TaskEnergyCost,
  VisualTimerStyle,
  WorkweekPreset,
} from '@adhd-sec-brain/shared';
import {
  BrainDumpEntity,
  GoalEntity,
  GoalRecurringStepEntity,
  NightBriefEntity,
  ParkedCaptureEntity,
  SavePointEntity,
  TaskEntity,
  TaskMicroStepEntity,
  WorkspaceEntity,
} from '../../database/entities/index';

export function toFocusProfileDto(ws: WorkspaceEntity): FocusProfileDto {
  return {
    coachingTone: ws.coachingTone ?? CoachingTone.WARM,
    sensoryTheme: ws.sensoryTheme ?? SensoryTheme.OBSIDIAN,
    timerStyle: ws.timerStyle ?? VisualTimerStyle.DISK,
    soundscape: ws.soundscape ?? SoundscapeType.BROWN,
    autoPlayAudioOnFocus: Boolean(ws.autoPlayAudioOnFocus),
    defaultFocusMinutes: ws.defaultFocusMinutes ?? 2,
    hyperfocusCheckMinutes: ws.hyperfocusCheckMinutes ?? null,
    eveningWindDownHour: ws.eveningWindDownHour ?? DEFAULT_EVENING_WIND_DOWN_HOUR,
    logicalDayStartHour: ws.logicalDayStartHour ?? LOGICAL_DAY_START_HOUR,
    workweekPreset: ws.workweekPreset ?? WorkweekPreset.SUN_THU,
    maxTodayCap: ws.maxTodayCap ?? 3,
    maxSpotlightGoals: ws.maxSpotlightGoals ?? 3,
    currentEnergy: ws.currentEnergy ?? EnergyState.STEADY,
    currentEnergyUpdatedAt: ws.currentEnergyUpdatedAt
      ? ws.currentEnergyUpdatedAt.toISOString()
      : null,
    dopamineMenu:
      Array.isArray(ws.dopamineMenu) && ws.dopamineMenu.length > 0
        ? ws.dopamineMenu
        : [...DEFAULT_DOPAMINE_MENU],
    notificationsEnabled: Boolean(ws.notificationsEnabled),
    onboardingCompleted: Boolean(ws.onboardingCompleted),
    prayerPresetEnabled: ws.prayerPresetEnabled ?? true,
    prayerCityKey: ws.prayerCityKey ?? null,
    prayerLat: ws.prayerLat ?? null,
    prayerLng: ws.prayerLng ?? null,
    prayerCalcMethod: ws.prayerCalcMethod ?? null,
    prayerBufferMinutes: ws.prayerBufferMinutes ?? DEFAULT_PRAYER_BUFFER_MINUTES,
  };
}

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
  linkedNotesCount = 0,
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
    linkedNotesCount,
    recurringSteps,
    createdAt: goal.createdAt.toISOString(),
  };
}

export function toLinkedMemoryNoteSummary(
  capture: ParkedCaptureEntity,
): LinkedMemoryNoteSummaryDto {
  return {
    id: capture.id,
    title: capture.title,
    body: capture.body ?? null,
    url: capture.url ?? null,
    kind: capture.kind ?? MemoryNoteKind.IDEA,
    tags: Array.isArray(capture.tags) ? capture.tags : [],
  };
}

export function toMemoryNoteDto(
  capture: ParkedCaptureEntity,
  options?: {
    goalTitle?: string | null;
    linkedTaskTitle?: string | null;
  },
): MemoryNoteDto {
  return {
    id: capture.id,
    title: capture.title,
    body: capture.body ?? null,
    url: capture.url ?? null,
    kind: capture.kind ?? (capture.url ? MemoryNoteKind.LINK : MemoryNoteKind.IDEA),
    tags: Array.isArray(capture.tags) ? capture.tags : [],
    goalId: capture.goalId ?? null,
    goalTitle: options?.goalTitle ?? capture.goal?.title ?? null,
    linkedTaskId: capture.linkedTaskId ?? capture.promotedTaskId ?? null,
    linkedTaskTitle: options?.linkedTaskTitle ?? capture.linkedTask?.title ?? null,
    promotedTaskId: capture.promotedTaskId ?? null,
    isPinned: Boolean(capture.isPinned),
    createdAt: capture.createdAt.toISOString(),
    updatedAt: (capture.updatedAt ?? capture.createdAt).toISOString(),
  };
}

export const toParkedCaptureDto = toMemoryNoteDto;

export function toBrainDumpHistoryItemDto(
  dump: BrainDumpEntity,
): BrainDumpHistoryItemDto {
  return {
    id: dump.id,
    rawText: dump.rawText,
    source: dump.source,
    summary: dump.aiSummary,
    providerUsed: dump.providerUsed,
    createdAt: dump.createdAt.toISOString(),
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
    linkedNotes?: ParkedCaptureEntity[];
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
    energyCost: task.energyCost ?? TaskEnergyCost.MEDIUM,
    dueAt: task.dueAt ? task.dueAt.toISOString() : null,
    checkpointAt: task.checkpointAt ? task.checkpointAt.toISOString() : null,
    sortOrder: task.sortOrder,
    lastTouchedAt: task.lastTouchedAt.toISOString(),
    completedAt: task.completedAt ? task.completedAt.toISOString() : null,
    createdAt: task.createdAt.toISOString(),
    wrapUpSteps,
    latestSavePoint: latestSp ? toSavePointDto(latestSp, task.title) : null,
    linkedNotes: (options?.linkedNotes ?? []).map(toLinkedMemoryNoteSummary),
  };
}
