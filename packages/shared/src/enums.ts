export const DEFAULT_WORKSPACE_ID = '00000000-0000-0000-0000-000000000001';
export const DEFAULT_TIMEZONE = 'Africa/Cairo';
export const DEFAULT_LOCALE = 'ar' as const;

export const FOCUS_CAP_TOTAL = 3;
export const TODAY_QUEUE_CAP = 2; // 1 Now Task + 2 Today Queue = 3 Focus Cap
export const MIN_FOCUS_CAP = 2;
export const MAX_FOCUS_CAP = 4;

export const SPOTLIGHT_GOALS_CAP = 3;
export const MIN_SPOTLIGHT_GOALS_CAP = 1;
export const MAX_SPOTLIGHT_GOALS_CAP = 10;

export const MIN_FOCUS_SESSION_MINUTES = 1;
export const MAX_CUSTOM_FOCUS_MINUTES = 240;
export const MAX_PRAYER_ANCHOR_SECONDS = 43_200; // 12 hours
export const MIN_DEFAULT_FOCUS_MINUTES = 1;
export const MAX_DEFAULT_FOCUS_MINUTES = 180;
export const DEFAULT_PRAYER_BUFFER_MINUTES = 5;
export const PRAYER_BUFFER_OPTIONS = [0, 5, 10, 15] as const;

export const CHECKPOINT_LEAD_HOURS = 36;
export const CHECKPOINT_WINDOW_HOURS = 48;
export const LOGICAL_DAY_START_HOUR = 4;
export const DEFAULT_EVENING_WIND_DOWN_HOUR = 20;
export const MIN_FOCUS_RECORD_SECONDS = 60;
export const OPEN_SESSION_STALE_SECONDS = 10_800;

export const DEFAULT_DOPAMINE_MENU = [
  'اشرب كوب ماء بارد',
  'تمدد دقيقتين بعيداً عن الشاشة',
  'امشِ في الغرفة لـ ٣ دقائق',
  'تنفس هادئ ٤-٤-٤ لـ ٥ مرات',
  'افتح النافذة واستنشق هواءً نقياً',
] as const;

export enum TaskBucket {
  NOW = 'NOW',
  TODAY = 'TODAY',
  LATER = 'LATER',
  DONE = 'DONE',
  LET_GO = 'LET_GO',
}

export enum TaskEnergyCost {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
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

export enum EnergyState {
  HEAVY = 'HEAVY',
  STEADY = 'STEADY',
  FLOW = 'FLOW',
}

export enum CoachingTone {
  WARM = 'WARM',
  DIRECT = 'DIRECT',
  CALM = 'CALM',
}

export enum SensoryTheme {
  OBSIDIAN = 'OBSIDIAN',
  SAGE = 'SAGE',
  DAYLIGHT = 'DAYLIGHT',
}

export enum VisualTimerStyle {
  DISK = 'DISK',
  BAR = 'BAR',
  MINIMAL = 'MINIMAL',
}

export enum SoundscapeType {
  OFF = 'OFF',
  BROWN = 'BROWN',
  PINK = 'PINK',
  RAIN = 'RAIN',
}

export enum WorkweekPreset {
  SUN_THU = 'SUN_THU',
  MON_FRI = 'MON_FRI',
}

export enum MemoryNoteKind {
  IDEA = 'IDEA',
  NOTE = 'NOTE',
  LINK = 'LINK',
  DISTRACTION = 'DISTRACTION',
}

export enum StaleSweepAction {
  KEEP_TODAY = 'KEEP_TODAY',
  MOVE_LATER = 'MOVE_LATER',
  ARCHIVE_TO_MEMORY = 'ARCHIVE_TO_MEMORY',
  LET_GO = 'LET_GO',
}

export enum PrayerCalcMethod {
  EGYPTIAN = 'EGYPTIAN',
  UMM_AL_QURA = 'UMM_AL_QURA',
  MUSLIM_WORLD_LEAGUE = 'MUSLIM_WORLD_LEAGUE',
  KARACHI = 'KARACHI',
  NORTH_AMERICA = 'NORTH_AMERICA',
  DUBAI = 'DUBAI',
  KUWAIT = 'KUWAIT',
  QATAR = 'QATAR',
  TURKEY = 'TURKEY',
  SINGAPORE = 'SINGAPORE',
}

export type ObligatoryPrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
