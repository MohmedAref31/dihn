import {
  AiKeyStatusDto,
  AiKeyTestResultDto,
  AiProviderName,
  AuthResponseDto,
  AuthUserDto,
  BrainDumpHistoryItemDto,
  BrainDumpResultDto,
  BrainDumpSource,
  CoachingTone,
  CockpitBoardDto,
  DriftedResponseDto,
  EnergyState,
  FocusProfileDto,
  FocusSessionDto,
  FocusSessionMode,
  FocusSessionStatus,
  FocusStatsDto,
  GoalDto,
  GoalHorizon,
  GoalStatus,
  MemoryNoteDto,
  MemoryNoteKind,
  MicroStepDto,
  MorningEnergy,
  NightBriefDto,
  PrayerCalcMethod,
  RecurrenceCadence,
  RecurringStepDto,
  SavePointDto,
  SensoryTheme,
  SoundscapeType,
  StaleSweepAction,
  TaskBucket,
  TaskDto,
  TaskEnergyCost,
  UnifiedSearchResultDto,
  VisualTimerStyle,
  WorkweekPreset,
} from '@adhd-sec-brain/shared';

import { clearSwAuthConfig, syncSwAuthConfig } from './sw-auth-bridge';

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') || 'http://localhost:3001';

const AUTH_TOKEN_STORAGE_KEY = 'dihn_auth_token';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function getStoredAuthToken(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setStoredAuthToken(token: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = token.trim();
  try {
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, trimmed);
  } catch {
    // ignore storage failures
  }
  void syncSwAuthConfig({
    token: trimmed,
    apiBase: API_BASE,
    timezone: getBrowserTimeZone(),
  });
}

export function clearStoredAuthToken(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    // ignore
  }
  void clearSwAuthConfig();
}

export function getBrowserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
  } catch {
    return 'Africa/Cairo';
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredAuthToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'x-timezone': getBrowserTimeZone(),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  });

  if (!res.ok) {
    if (res.status === 401) {
      clearStoredAuthToken();
    }
    const body = await res.json().catch(() => ({}));
    const msg =
      typeof body?.message === 'string'
        ? body.message
        : Array.isArray(body?.message)
          ? body.message[0]
          : `Request failed (${res.status})`;
    throw new ApiError(res.status, msg);
  }

  return res.json() as Promise<T>;
}

export const dihnApi = {
  getBoard(): Promise<CockpitBoardDto> {
    return apiFetch<CockpitBoardDto>('/tasks/board');
  },

  getFocusProfile(): Promise<FocusProfileDto> {
    return apiFetch<FocusProfileDto>('/settings/profile');
  },

  updateFocusProfile(payload: {
    coachingTone?: CoachingTone;
    sensoryTheme?: SensoryTheme;
    timerStyle?: VisualTimerStyle;
    soundscape?: SoundscapeType;
    autoPlayAudioOnFocus?: boolean;
    defaultFocusMinutes?: number;
    hyperfocusCheckMinutes?: number | null;
    eveningWindDownHour?: number;
    logicalDayStartHour?: number;
    workweekPreset?: WorkweekPreset;
    maxTodayCap?: number;
    maxSpotlightGoals?: number;
    currentEnergy?: EnergyState;
    dopamineMenu?: string[];
    notificationsEnabled?: boolean;
    onboardingCompleted?: boolean;
    prayerPresetEnabled?: boolean;
    prayerCityKey?: string | null;
    prayerLat?: number | null;
    prayerLng?: number | null;
    prayerCalcMethod?: PrayerCalcMethod | null;
    prayerBufferMinutes?: number;
  }): Promise<FocusProfileDto> {
    return apiFetch<FocusProfileDto>('/settings/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  setLiveEnergy(energy: EnergyState): Promise<FocusProfileDto> {
    return apiFetch<FocusProfileDto>('/settings/energy', {
      method: 'POST',
      body: JSON.stringify({ energy }),
    });
  },

  submitBrainDump(
    rawText: string,
    source: BrainDumpSource = BrainDumpSource.TEXT,
  ): Promise<BrainDumpResultDto> {
    return apiFetch<BrainDumpResultDto>('/brain-dumps', {
      method: 'POST',
      body: JSON.stringify({ rawText, source }),
    });
  },

  listBrainDumps(): Promise<BrainDumpHistoryItemDto[]> {
    return apiFetch<BrainDumpHistoryItemDto[]>('/brain-dumps');
  },

  transcribeVoice(
    audioBase64: string,
    mimeType: string,
  ): Promise<{ transcript: string }> {
    return apiFetch<{ transcript: string }>('/brain-dumps/transcribe', {
      method: 'POST',
      body: JSON.stringify({ audioBase64, mimeType }),
    });
  },

  createQuickTask(payload: {
    title: string;
    entryStep?: string;
    estimatedMinutes?: number;
    energyCost?: TaskEnergyCost;
    goalId?: string | null;
    dueAt?: string | null;
    bucket?: TaskBucket;
  }): Promise<TaskDto> {
    return apiFetch<TaskDto>('/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  sweepStaleTasks(
    action: StaleSweepAction,
    taskIds?: string[],
  ): Promise<{ affectedCount: number }> {
    return apiFetch<{ affectedCount: number }>('/tasks/sweep-stale', {
      method: 'POST',
      body: JSON.stringify({ action, ...(taskIds ? { taskIds } : {}) }),
    });
  },

  pickEasierTask(): Promise<TaskDto | null> {
    return apiFetch<TaskDto | null>('/tasks/pick-easier', { method: 'POST' });
  },

  updateTask(
    taskId: string,
    payload: {
      bucket?: TaskBucket;
      goalId?: string | null;
      title?: string;
      entryStep?: string;
      estimatedMinutes?: number;
      energyCost?: TaskEnergyCost;
      dueAt?: string | null;
      swapWithTaskId?: string;
    },
  ): Promise<TaskDto> {
    return apiFetch<TaskDto>(`/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteTask(taskId: string): Promise<{ deleted: true }> {
    return apiFetch<{ deleted: true }>(`/tasks/${taskId}`, {
      method: 'DELETE',
    });
  },

  shrinkEntryStep(taskId: string): Promise<TaskDto> {
    return apiFetch<TaskDto>(`/tasks/${taskId}/stuck`, { method: 'POST' });
  },

  openClose10(taskId: string): Promise<TaskDto> {
    return apiFetch<TaskDto>(`/tasks/${taskId}/close-10`, { method: 'POST' });
  },

  toggleMicroStep(
    taskId: string,
    stepId: string,
    isDone: boolean,
  ): Promise<MicroStepDto> {
    return apiFetch<MicroStepDto>(`/tasks/${taskId}/micro-steps/${stepId}`, {
      method: 'PATCH',
      body: JSON.stringify({ isDone }),
    });
  },

  createGoal(payload: {
    title: string;
    horizon: GoalHorizon;
    targetAt?: string | null;
  }): Promise<GoalDto> {
    return apiFetch<GoalDto>('/goals', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateGoal(
    goalId: string,
    payload: {
      status?: GoalStatus;
      swapWithGoalId?: string;
      title?: string;
      horizon?: GoalHorizon;
      targetAt?: string | null;
    },
  ): Promise<GoalDto> {
    return apiFetch<GoalDto>(`/goals/${goalId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteGoal(goalId: string): Promise<{ deleted: true }> {
    return apiFetch<{ deleted: true }>(`/goals/${goalId}`, {
      method: 'DELETE',
    });
  },

  generateGoalNextStep(goalId: string): Promise<TaskDto> {
    return apiFetch<TaskDto>(`/goals/${goalId}/next-step`, { method: 'POST' });
  },

  parkCapture(
    titleOrPayload?:
      | string
      | {
          title?: string;
          body?: string | null;
          url?: string | null;
          kind?: MemoryNoteKind;
          tags?: string[];
          goalId?: string | null;
          linkedTaskId?: string | null;
          isPinned?: boolean;
        },
    url?: string,
  ): Promise<MemoryNoteDto> {
    const body =
      typeof titleOrPayload === 'object' && titleOrPayload !== null
        ? titleOrPayload
        : {
            ...(titleOrPayload?.trim() ? { title: titleOrPayload.trim() } : {}),
            ...(url?.trim() ? { url: url.trim() } : {}),
          };
    return apiFetch<MemoryNoteDto>('/parking-lot', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  updateMemoryNote(
    captureId: string,
    payload: {
      title?: string;
      body?: string | null;
      url?: string | null;
      kind?: MemoryNoteKind;
      tags?: string[];
      goalId?: string | null;
      linkedTaskId?: string | null;
      isPinned?: boolean;
      archived?: boolean;
    },
  ): Promise<MemoryNoteDto> {
    return apiFetch<MemoryNoteDto>(`/parking-lot/${captureId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  promoteCapture(captureId: string): Promise<TaskDto> {
    return apiFetch<TaskDto>(`/parking-lot/${captureId}/promote`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  deleteCapture(captureId: string): Promise<{ deleted: true }> {
    return apiFetch<{ deleted: true }>(`/parking-lot/${captureId}`, {
      method: 'DELETE',
    });
  },

  searchWorkspace(q: string): Promise<UnifiedSearchResultDto> {
    return apiFetch<UnifiedSearchResultDto>(
      `/search?q=${encodeURIComponent(q)}`,
    );
  },

  upsertNightBrief(payload: {
    taskId?: string | null;
    firstMoveTitle?: string;
    morningEnergy: MorningEnergy;
  }): Promise<NightBriefDto> {
    return apiFetch<NightBriefDto>('/night-brief', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteNightBrief(): Promise<{ deleted: boolean }> {
    return apiFetch<{ deleted: boolean }>('/night-brief', {
      method: 'DELETE',
    });
  },

  drifted(distractionText?: string): Promise<DriftedResponseDto> {
    return apiFetch<DriftedResponseDto>('/focus/drifted', {
      method: 'POST',
      body: JSON.stringify(
        distractionText?.trim() ? { distractionText: distractionText.trim() } : {},
      ),
    });
  },

  createSavePoint(payload: {
    taskId: string;
    recapText: string;
    nextTwoMinStep: string;
  }): Promise<SavePointDto> {
    return apiFetch<SavePointDto>('/focus/save-point', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getFocusStats(): Promise<FocusStatsDto> {
    return apiFetch<FocusStatsDto>('/focus/stats');
  },

  startFocusSession(payload: {
    taskId?: string;
    freeSession?: boolean;
    mode: FocusSessionMode;
    plannedSeconds?: number;
    targetEndAt?: string;
    anchorLabel?: string;
  }): Promise<FocusSessionDto> {
    return apiFetch<FocusSessionDto>('/focus/sessions/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  pauseFocusSession(sessionId: string): Promise<FocusSessionDto> {
    return apiFetch<FocusSessionDto>(`/focus/sessions/${sessionId}/pause`, {
      method: 'POST',
    });
  },

  resumeFocusSession(sessionId: string): Promise<FocusSessionDto> {
    return apiFetch<FocusSessionDto>(`/focus/sessions/${sessionId}/resume`, {
      method: 'POST',
    });
  },

  extendFocusSession(
    sessionId: string,
    payload: { addSeconds?: number; switchToOpen?: boolean },
  ): Promise<FocusSessionDto> {
    return apiFetch<FocusSessionDto>(`/focus/sessions/${sessionId}/extend`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  finishFocusSession(
    sessionId: string,
    payload?: { status?: FocusSessionStatus; overrideMinutes?: number },
  ): Promise<FocusSessionDto> {
    return apiFetch<FocusSessionDto>(`/focus/sessions/${sessionId}/finish`, {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    });
  },

  createRecurringStep(
    goalId: string,
    payload: {
      title: string;
      entryStep?: string;
      estimatedMinutes?: number;
      cadence?: RecurrenceCadence;
    },
  ): Promise<RecurringStepDto> {
    return apiFetch<RecurringStepDto>(`/goals/${goalId}/recurring-steps`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateRecurringStep(
    goalId: string,
    stepId: string,
    payload: {
      title?: string;
      cadence?: RecurrenceCadence;
      isActive?: boolean;
    },
  ): Promise<RecurringStepDto> {
    return apiFetch<RecurringStepDto>(`/goals/${goalId}/recurring-steps/${stepId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteRecurringStep(goalId: string, stepId: string): Promise<{ deleted: true }> {
    return apiFetch<{ deleted: true }>(`/goals/${goalId}/recurring-steps/${stepId}`, {
      method: 'DELETE',
    });
  },

  register(payload: {
    name: string;
    email: string;
    password: string;
  }): Promise<AuthResponseDto> {
    return apiFetch<AuthResponseDto>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }): Promise<AuthResponseDto> {
    return apiFetch<AuthResponseDto>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getMe(): Promise<AuthUserDto> {
    return apiFetch<AuthUserDto>('/auth/me');
  },

  getAiKeys(): Promise<AiKeyStatusDto[]> {
    return apiFetch<AiKeyStatusDto[]>('/settings/ai-keys');
  },

  saveAiKey(provider: AiProviderName, apiKey: string): Promise<AiKeyStatusDto> {
    return apiFetch<AiKeyStatusDto>(`/settings/ai-keys/${provider}`, {
      method: 'PUT',
      body: JSON.stringify({ apiKey }),
    });
  },

  testAiKey(provider: AiProviderName): Promise<AiKeyTestResultDto> {
    return apiFetch<AiKeyTestResultDto>(`/settings/ai-keys/${provider}/test`, {
      method: 'POST',
    });
  },

  deleteAiKey(provider: AiProviderName): Promise<{ deleted: true }> {
    return apiFetch<{ deleted: true }>(`/settings/ai-keys/${provider}`, {
      method: 'DELETE',
    });
  },
};
