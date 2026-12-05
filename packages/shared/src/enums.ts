export const DEFAULT_WORKSPACE_ID = '00000000-0000-0000-0000-000000000001';
export const DEFAULT_TIMEZONE = 'Africa/Cairo';
export const DEFAULT_LOCALE = 'ar' as const;

export const FOCUS_CAP_TOTAL = 3;
export const TODAY_QUEUE_CAP = 2; // 1 Now Task + 2 Today Queue = 3 Focus Cap
export const SPOTLIGHT_GOALS_CAP = 3;
export const CHECKPOINT_LEAD_HOURS = 36;
export const CHECKPOINT_WINDOW_HOURS = 48;
export const LOGICAL_DAY_START_HOUR = 4;
export const MIN_FOCUS_RECORD_SECONDS = 60;
export const OPEN_SESSION_STALE_SECONDS = 10_800;

export enum TaskBucket {
  NOW = 'NOW',
  TODAY = 'TODAY',
  LATER = 'LATER',
  DONE = 'DONE',
  LET_GO = 'LET_GO',
}

export enum GoalHorizon {
  SHORT = 'SHORT',
  LONG = 'LONG',
}

export enum GoalStatus {
  SPOTLIGHT = 'SPOTLIGHT',
  PAUSED = 'PAUSED',
  COMPLETED = 'COMPLETED',
  ARCHIVED = 'ARCHIVED',
}

export enum MicroStepKind {
  ENTRY = 'ENTRY',
  WRAP_UP = 'WRAP_UP',
}

export enum BrainDumpSource {
  TEXT = 'TEXT',
  VOICE = 'VOICE',
}

export enum QuickCommand {
  STUCK = 'STUCK',
  BRAIN_DUMP = 'BRAIN_DUMP',
  CLOSE_10 = 'CLOSE_10',
  DRIFTED = 'DRIFTED',
  SAVE_POINT = 'SAVE_POINT',
}

export enum FocusSessionMode {
  SPARK = 'SPARK',
  TIMED = 'TIMED',
  OPEN = 'OPEN',
}

export enum FocusSessionStatus {
  ACTIVE = 'ACTIVE',
  PAUSED = 'PAUSED',
  COMPLETED = 'COMPLETED',
  ENDED_EARLY = 'ENDED_EARLY',
}

export enum RecurrenceCadence {
  DAILY = 'DAILY',
  WEEKDAYS = 'WEEKDAYS',
}

export enum MorningEnergy {
  HEAVY = 'HEAVY',
  OK = 'OK',
  SHARP = 'SHARP',
}
