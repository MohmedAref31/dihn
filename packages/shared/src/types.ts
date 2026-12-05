import {
  BrainDumpSource,
  FocusSessionMode,
  FocusSessionStatus,
  GoalHorizon,
  GoalStatus,
  MicroStepKind,
  MorningEnergy,
  RecurrenceCadence,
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

export interface RecurringStepDto {
  id: string;
  goalId: string;
  title: string;
  entryStep: string;
  estimatedMinutes: number;
  cadence: RecurrenceCadence;
  isActive: boolean;
  completedToday: boolean;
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
  recurringSteps: RecurringStepDto[];
  createdAt: string;
}

export interface TaskDto {
  id: string;
  goalId: string | null;
  goalTitle: string | null;
  recurringStepId: string | null;
  isRecurring: boolean;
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
  url: string | null;
  promotedTaskId: string | null;
  createdAt: string;
}

export interface NightBriefDto {
  id: string;
  targetLogicalDate: string;
  taskId: string | null;
  firstMoveTitle: string;
  morningEnergy: MorningEnergy;
  appliedAt: string | null;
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
  activeNightBrief: NightBriefDto | null;
  pendingNightBrief: NightBriefDto | null;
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

export interface FocusSessionDto {
  id: string;
  taskId: string | null;
  taskTitle: string | null;
  goalId: string | null;
  goalTitle: string | null;
  mode: FocusSessionMode;
  status: FocusSessionStatus;
  plannedSeconds: number | null;
  actualSeconds: number;
  totalPausedSeconds: number;
  startedAt: string;
  pausedAt: string | null;
  endedAt: string | null;
  needsDurationConfirm: boolean;
}

export interface DailyFocusBucketDto {
  dateKey: string;
  labelAr: string;
  minutes: number;
  sessionsCount: number;
}

export interface GoalFocusBreakdownDto {
  goalId: string | null;
  goalTitle: string;
  minutes: number;
  sessionsCount: number;
}

export interface FocusStatsDto {
  activeSession: FocusSessionDto | null;
  todayMinutes: number;
  todaySessionsCount: number;
  activeDaysLast7: number;
  peakWindowLabelAr: string | null;
  last7Days: DailyFocusBucketDto[];
  byGoal: GoalFocusBreakdownDto[];
  recentSessions: FocusSessionDto[];
}

export type AiProviderName = 'gemini' | 'groq' | 'openrouter';

export interface AuthUserDto {
  id: string;
  email: string;
  name: string;
  workspaceId: string;
}

export interface AuthResponseDto {
  accessToken: string;
  user: AuthUserDto;
}

export interface AiKeyStatusDto {
  provider: AiProviderName;
  configured: boolean;
  keyHint: string | null;
  updatedAt: string | null;
}
