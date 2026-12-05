import {
  BrainDumpSource,
  GoalHorizon,
  GoalStatus,
  MicroStepKind,
  TaskBucket,
} from './enums';

export interface MicroStepDto {
  id: string;
  taskId: string;
  kind: MicroStepKind;
  label: string;
  isDone: boolean;
  position: number;
}

export interface SavePointDto {
  id: string;
  taskId: string;
  taskTitle: string;
  recapText: string;
  nextTwoMinStep: string;
  createdAt: string;
}

export interface GoalDto {
  id: string;
  title: string;
  horizon: GoalHorizon;
  status: GoalStatus;
  targetAt: string | null;
  checkpointAt: string | null;
  completedStepsCount: number;
  openTasksCount: number;
  createdAt: string;
}

export interface TaskDto {
  id: string;
  goalId: string | null;
  goalTitle: string | null;
  title: string;
  bucket: TaskBucket;
  entryStep: string;
  estimatedMinutes: number;
  dueAt: string | null;
  checkpointAt: string | null;
  sortOrder: number;
  lastTouchedAt: string;
  completedAt: string | null;
  createdAt: string;
  wrapUpSteps: MicroStepDto[];
  latestSavePoint: SavePointDto | null;
}

export interface ParkedCaptureDto {
  id: string;
  title: string;
  promotedTaskId: string | null;
  createdAt: string;
}

export interface CheckpointItemDto {
  kind: 'TASK' | 'GOAL';
  id: string;
  title: string;
  dueAt: string;
  checkpointAt: string;
  hoursRemaining: number;
}

export interface CockpitBoardDto {
  nowTask: TaskDto | null;
  todayQueue: TaskDto[];
  later: TaskDto[];
  parkingLot: ParkedCaptureDto[];
  goals: {
    spotlight: GoalDto[];
    paused: GoalDto[];
  };
  upcomingCheckpoints: CheckpointItemDto[];
  staleYesterday: TaskDto[];
  latestWorkspaceSavePoint: SavePointDto | null;
  focusCapCount: number;
}

export interface BrainDumpResultDto {
  dumpId: string;
  summary: string;
  providerUsed: string;
  createdTasks: TaskDto[];
  createdParkedCaptures: ParkedCaptureDto[];
  createdGoals: GoalDto[];
  overflowedToLaterCount: number;
  pausedGoalsCount: number;
}

export interface DriftedResponseDto {
  refocusMessage: string;
  parkedCapture: ParkedCaptureDto | null;
}

export interface CreateBrainDumpRequest {
  rawText: string;
  source?: BrainDumpSource;
}
