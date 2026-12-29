import {
  BrainDumpSource,
  CoachingTone,
  EnergyState,
  FocusSessionMode,
  FocusSessionStatus,
  GoalHorizon,
  GoalStatus,
  MemoryNoteKind,
  MicroStepKind,
  MorningEnergy,
  PrayerCalcMethod,
  RecurrenceCadence,
  SensoryTheme,
  SoundscapeType,
  TaskBucket,
  TaskEnergyCost,
  VisualTimerStyle,
  WorkweekPreset,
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

export interface LinkedMemoryNoteSummaryDto {
  id: string;
  title: string;
  body: string | null;
  url: string | null;
  kind: MemoryNoteKind;
  tags: string[];
}

export interface MemoryNoteDto {
  id: string;
  title: string;
  body: string | null;
  url: string | null;
  kind: MemoryNoteKind;
  tags: string[];
  goalId: string | null;
  goalTitle: string | null;
  linkedTaskId: string | null;
  linkedTaskTitle: string | null;
  promotedTaskId: string | null;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ParkedCaptureDto = MemoryNoteDto;

export interface BrainDumpHistoryItemDto {
  id: string;
  rawText: string;
  source: BrainDumpSource;
  summary: string;
  providerUsed: string;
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
  linkedNotesCount: number;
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
  energyCost: TaskEnergyCost;
  dueAt: string | null;
  checkpointAt: string | null;
  sortOrder: number;
  lastTouchedAt: string;
  completedAt: string | null;
  createdAt: string;
  wrapUpSteps: MicroStepDto[];
  latestSavePoint: SavePointDto | null;
  linkedNotes: LinkedMemoryNoteSummaryDto[];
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

export interface FocusProfileDto {
  coachingTone: CoachingTone;
  sensoryTheme: SensoryTheme;
  timerStyle: VisualTimerStyle;
  soundscape: SoundscapeType;
  autoPlayAudioOnFocus: boolean;
  defaultFocusMinutes: number;
  hyperfocusCheckMinutes: number | null;
  eveningWindDownHour: number;
  logicalDayStartHour: number;
  workweekPreset: WorkweekPreset;
  maxTodayCap: number;
  maxSpotlightGoals: number;
  currentEnergy: EnergyState;
  currentEnergyUpdatedAt: string | null;
  dopamineMenu: string[];
  notificationsEnabled: boolean;
  onboardingCompleted: boolean;
  prayerPresetEnabled: boolean;
  prayerCityKey: string | null;
  prayerLat: number | null;
  prayerLng: number | null;
  prayerCalcMethod: PrayerCalcMethod | null;
  prayerBufferMinutes: number;
}

export interface CockpitBoardDto {
  focusProfile: FocusProfileDto;
  nowTask: TaskDto | null;
  todayQueue: TaskDto[];
  later: TaskDto[];
  doneToday: TaskDto[];
  parkingLot: MemoryNoteDto[];
  memoryNotes: MemoryNoteDto[];
  recentDumps: BrainDumpHistoryItemDto[];
  goals: {
    spotlight: GoalDto[];
    paused: GoalDto[];
  };
  upcomingCheckpoints: CheckpointItemDto[];
  staleYesterday: TaskDto[];
  latestWorkspaceSavePoint: SavePointDto | null;
  focusCapCount: number;
  focusCapMax: number;
  spotlightGoalsCapMax: number;
  needsDailyLaunch: boolean;
  daysSinceLastActivity: number;
  activeNightBrief: NightBriefDto | null;
  pendingNightBrief: NightBriefDto | null;
}

export interface BrainDumpResultDto {
  dumpId: string;
  summary: string;
  providerUsed: string;
  createdTasks: TaskDto[];
  createdParkedCaptures: MemoryNoteDto[];
  createdGoals: GoalDto[];
  overflowedToLaterCount: number;
  pausedGoalsCount: number;
}

export interface DriftedResponseDto {
  refocusMessage: string;
  parkedCapture: MemoryNoteDto | null;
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
  targetEndAt: string | null;
  anchorLabel: string | null;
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
  isCurrentlyPeakWindow: boolean;
  last7Days: DailyFocusBucketDto[];
  byGoal: GoalFocusBreakdownDto[];
  recentSessions: FocusSessionDto[];
}

export interface UnifiedSearchResultDto {
  tasks: TaskDto[];
  goals: GoalDto[];
  memoryNotes: MemoryNoteDto[];
  brainDumps: BrainDumpHistoryItemDto[];
  savePoints: SavePointDto[];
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

export interface AiKeyTestResultDto {
  provider: AiProviderName;
  ok: boolean;
  status: 'valid' | 'missing' | 'invalid_key' | 'rate_limited' | 'error';
  message: string;
  modelUsed?: string | null;
}
