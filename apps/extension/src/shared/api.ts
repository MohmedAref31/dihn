import {
  AuthResponseDto,
  BrainDumpResultDto,
  BrainDumpSource,
  CockpitBoardDto,
  DriftedResponseDto,
  EnergyState,
  FocusProfileDto,
  FocusSessionDto,
  FocusSessionMode,
  FocusSessionStatus,
  FocusStatsDto,
  MemoryNoteDto,
  MemoryNoteKind,
  TaskBucket,
  TaskDto,
  UnifiedSearchResultDto,
} from '@adhd-sec-brain/shared';
import { getExtConfig } from './storage';

export class ExtApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function getTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
  } catch {
    return 'Africa/Cairo';
  }
}

async function apiFetch<T>(
  path: string,
  init?: RequestInit,
  explicitApiUrl?: string,
): Promise<T> {
  const cfg = await getExtConfig();
  const baseUrl = (explicitApiUrl || cfg.apiUrl).replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'x-timezone': getTimeZone(),
      ...(cfg.accessToken ? { Authorization: `Bearer ${cfg.accessToken}` } : {}),
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const msg =
      typeof body?.message === 'string'
        ? body.message
        : Array.isArray(body?.message)
          ? body.message[0]
          : `فشل الطلب (${res.status})`;
    throw new ExtApiError(res.status, msg);
  }

  return res.json() as Promise<T>;
}

export const extApi = {
  login(
    email: string,
    password: string,
    explicitApiUrl?: string,
  ): Promise<AuthResponseDto> {
    return apiFetch<AuthResponseDto>(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
      explicitApiUrl,
    );
  },

  getBoard(): Promise<CockpitBoardDto> {
    return apiFetch<CockpitBoardDto>('/tasks/board');
  },

  getFocusStats(): Promise<FocusStatsDto> {
    return apiFetch<FocusStatsDto>('/focus/stats');
  },

  setLiveEnergy(energy: EnergyState): Promise<FocusProfileDto> {
    return apiFetch<FocusProfileDto>('/settings/energy', {
      method: 'POST',
      body: JSON.stringify({ energy }),
    });
  },

  updateFocusProfile(patch: Partial<FocusProfileDto>): Promise<FocusProfileDto> {
    return apiFetch<FocusProfileDto>('/settings/profile', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  submitBrainDump(rawText: string): Promise<BrainDumpResultDto> {
    return apiFetch<BrainDumpResultDto>('/brain-dumps', {
      method: 'POST',
      body: JSON.stringify({ rawText, source: BrainDumpSource.TEXT }),
    });
  },

  createQuickTask(title: string): Promise<TaskDto> {
    return apiFetch<TaskDto>('/tasks', {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
  },

  parkMemoryNote(payload: {
    title?: string;
    body?: string | null;
    url?: string | null;
    kind?: MemoryNoteKind;
    tags?: string[];
  }): Promise<MemoryNoteDto> {
    return apiFetch<MemoryNoteDto>('/parking-lot', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  promoteCapture(captureId: string): Promise<TaskDto> {
    return apiFetch<TaskDto>(`/parking-lot/${captureId}/promote`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  shrinkEntryStep(taskId: string): Promise<TaskDto> {
    return apiFetch<TaskDto>(`/tasks/${taskId}/stuck`, { method: 'POST' });
  },

  pickEasierTask(): Promise<TaskDto | null> {
    return apiFetch<TaskDto | null>('/tasks/pick-easier', { method: 'POST' });
  },

  updateTask(
    taskId: string,
    payload: {
      bucket?: TaskBucket;
      entryStep?: string;
      swapWithTaskId?: string;
    },
  ): Promise<TaskDto> {
    return apiFetch<TaskDto>(`/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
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

  startFocusSession(payload: {
    taskId?: string;
    freeSession?: boolean;
    mode: FocusSessionMode;
    plannedSeconds?: number;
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

  searchWorkspace(q: string): Promise<UnifiedSearchResultDto> {
    return apiFetch<UnifiedSearchResultDto>(`/search?q=${encodeURIComponent(q)}`);
  },
};
