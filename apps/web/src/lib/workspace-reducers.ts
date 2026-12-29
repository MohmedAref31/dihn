import {
  EnergyState,
  FocusProfileDto,
  FocusSessionDto,
  FocusSessionMode,
  FocusSessionStatus,
  GoalDto,
  GoalHorizon,
  GoalStatus,
  MemoryNoteDto,
  MemoryNoteKind,
  MicroStepDto,
  MorningEnergy,
  NightBriefDto,
  RecurrenceCadence,
  RecurringStepDto,
  SavePointDto,
  StaleSweepAction,
  TaskBucket,
  TaskDto,
  TaskEnergyCost,
} from '@adhd-sec-brain/shared';
import type { WorkspaceSnapshot } from './optimistic-workspace-engine';

function recomputeFocusCap(board: WorkspaceSnapshot['board']): WorkspaceSnapshot['board'] {
  const focusCapCount = (board.nowTask ? 1 : 0) + board.todayQueue.length;
  return {
    ...board,
    focusCapCount,
    focusCapMax: board.focusProfile.maxTodayCap,
  };
}

function removeTaskFromBoard(
  board: WorkspaceSnapshot['board'],
  taskId: string,
): { board: WorkspaceSnapshot['board']; removed: TaskDto | null; wasNow: boolean } {
  let removed: TaskDto | null = null;
  let wasNow = false;
  let nowTask = board.nowTask;

  if (nowTask?.id === taskId) {
    removed = nowTask;
    wasNow = true;
    nowTask = null;
  }

  const todayQueue = board.todayQueue.filter((t) => {
    if (t.id === taskId) {
      removed = t;
      return false;
    }
    return true;
  });

  const later = board.later.filter((t) => {
    if (t.id === taskId) {
      removed = t;
      return false;
    }
    return true;
  });

  const doneToday = board.doneToday.filter((t) => {
    if (t.id === taskId) {
      removed = t;
      return false;
    }
    return true;
  });

  const staleYesterday = board.staleYesterday.filter((t) => t.id !== taskId);

  return {
    board: {
      ...board,
      nowTask,
      todayQueue,
      later,
      doneToday,
      staleYesterday,
    },
    removed,
    wasNow,
  };
}

function findTaskInBoard(board: WorkspaceSnapshot['board'], taskId: string): TaskDto | null {
  if (board.nowTask?.id === taskId) return board.nowTask;
  return (
    board.todayQueue.find((t) => t.id === taskId) ??
    board.later.find((t) => t.id === taskId) ??
    board.doneToday.find((t) => t.id === taskId) ??
    null
  );
}

function mapAllTasks(
  board: WorkspaceSnapshot['board'],
  mapper: (task: TaskDto) => TaskDto,
): WorkspaceSnapshot['board'] {
  return {
    ...board,
    nowTask: board.nowTask ? mapper(board.nowTask) : null,
    todayQueue: board.todayQueue.map(mapper),
    later: board.later.map(mapper),
    doneToday: board.doneToday.map(mapper),
    staleYesterday: board.staleYesterday.map(mapper),
  };
}

function sortMemoryNotes(notes: MemoryNoteDto[]): MemoryNoteDto[] {
  return [...notes].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

function clearActiveSessionIfMatchesTask(
  focusStats: WorkspaceSnapshot['focusStats'],
  taskId: string,
): WorkspaceSnapshot['focusStats'] {
  if (focusStats.activeSession?.taskId === taskId) {
    return { ...focusStats, activeSession: null };
  }
  return focusStats;
}

function resolveGoalTitle(
  board: WorkspaceSnapshot['board'],
  goalId: string | null | undefined,
): string | null {
  if (!goalId) return null;
  const g =
    board.goals.spotlight.find((item) => item.id === goalId) ??
    board.goals.paused.find((item) => item.id === goalId);
  return g?.title ?? null;
}

// ---------------------------------------------------------------------------
// Profile & Energy
// ---------------------------------------------------------------------------

export function applyProfilePatch(
  snapshot: WorkspaceSnapshot,
  patch: Partial<FocusProfileDto>,
): WorkspaceSnapshot {
  const focusProfile = { ...snapshot.board.focusProfile, ...patch };
  return {
    ...snapshot,
    board: {
      ...snapshot.board,
      focusProfile,
      focusCapMax: focusProfile.maxTodayCap,
      spotlightGoalsCapMax: focusProfile.maxSpotlightGoals,
    },
  };
}

export function reconcileProfile(
  snapshot: WorkspaceSnapshot,
  profile: FocusProfileDto,
): WorkspaceSnapshot {
  return {
    ...snapshot,
    board: {
      ...snapshot.board,
      focusProfile: profile,
      focusCapMax: profile.maxTodayCap,
      spotlightGoalsCapMax: profile.maxSpotlightGoals,
    },
  };
}

export function applyEnergySelection(
  snapshot: WorkspaceSnapshot,
  energy: EnergyState,
  nowIso = new Date().toISOString(),
): WorkspaceSnapshot {
  return applyProfilePatch(snapshot, {
    currentEnergy: energy,
    currentEnergyUpdatedAt: nowIso,
  });
}

export function reconcileEnergyProfile(
  snapshot: WorkspaceSnapshot,
  profile: FocusProfileDto,
): WorkspaceSnapshot {
  return reconcileProfile(snapshot, profile);
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

export function makeOptimisticTask(
  snapshot: WorkspaceSnapshot,
  tempId: string,
  payload: {
    title: string;
    entryStep?: string;
    estimatedMinutes?: number;
    energyCost?: TaskEnergyCost;
    goalId?: string | null;
    dueAt?: string | null;
    bucket?: TaskBucket;
  },
  nowIso = new Date().toISOString(),
): TaskDto {
  const cap = snapshot.board.focusProfile.maxTodayCap;
  const defaultBucket = !snapshot.board.nowTask
    ? TaskBucket.NOW
    : snapshot.board.focusCapCount < cap
      ? TaskBucket.TODAY
      : TaskBucket.LATER;
  const bucket = payload.bucket ?? defaultBucket;
  return {
    id: tempId,
    goalId: payload.goalId ?? null,
    goalTitle: resolveGoalTitle(snapshot.board, payload.goalId),
    recurringStepId: null,
    isRecurring: false,
    title: payload.title.trim(),
    bucket,
    entryStep: payload.entryStep?.trim() || 'افتح الخطوة الأولى لمدة دقيقتين فقط',
    estimatedMinutes: payload.estimatedMinutes ?? 15,
    energyCost: payload.energyCost ?? TaskEnergyCost.MEDIUM,
    dueAt: payload.dueAt ?? null,
    checkpointAt: null,
    sortOrder: 999,
    lastTouchedAt: nowIso,
    completedAt: null,
    createdAt: nowIso,
    wrapUpSteps: [],
    latestSavePoint: null,
    linkedNotes: [],
  };
}

export function insertTaskIntoBoard(
  board: WorkspaceSnapshot['board'],
  task: TaskDto,
): WorkspaceSnapshot['board'] {
  let nextBoard = board;
  if (task.bucket === TaskBucket.NOW) {
    const prevNow = nextBoard.nowTask;
    const cap = nextBoard.focusProfile.maxTodayCap;
    let todayQueue = nextBoard.todayQueue;
    let later = nextBoard.later;
    if (prevNow && prevNow.id !== task.id) {
      const demoted = { ...prevNow, bucket: TaskBucket.TODAY };
      if (todayQueue.length < cap - 1) {
        todayQueue = [{ ...demoted, bucket: TaskBucket.TODAY }, ...todayQueue];
      } else {
        later = [{ ...demoted, bucket: TaskBucket.LATER }, ...later];
      }
    }
    nextBoard = { ...nextBoard, nowTask: task, todayQueue, later };
  } else if (task.bucket === TaskBucket.TODAY) {
    nextBoard = { ...nextBoard, todayQueue: [...nextBoard.todayQueue, task] };
  } else if (task.bucket === TaskBucket.LATER) {
    nextBoard = { ...nextBoard, later: [task, ...nextBoard.later] };
  } else if (task.bucket === TaskBucket.DONE) {
    nextBoard = { ...nextBoard, doneToday: [task, ...nextBoard.doneToday] };
  }
  return recomputeFocusCap(nextBoard);
}

export function applyCreateTask(
  snapshot: WorkspaceSnapshot,
  task: TaskDto,
): WorkspaceSnapshot {
  return {
    ...snapshot,
    board: insertTaskIntoBoard(snapshot.board, task),
  };
}

export function reconcileTask(
  snapshot: WorkspaceSnapshot,
  serverTask: TaskDto,
  replaceId?: string,
): WorkspaceSnapshot {
  const idToMatch = replaceId ?? serverTask.id;
  const existing = findTaskInBoard(snapshot.board, idToMatch);
  // Preserve queue order when reconciling an update within the same bucket
  if (existing && existing.bucket === serverTask.bucket) {
    const board = mapAllTasks(snapshot.board, (t) =>
      t.id === idToMatch ? serverTask : t,
    );
    return {
      ...snapshot,
      board: recomputeFocusCap(board),
    };
  }
  const { board } = removeTaskFromBoard(snapshot.board, idToMatch);
  const withoutDuplicate =
    replaceId && replaceId !== serverTask.id
      ? removeTaskFromBoard(board, serverTask.id).board
      : board;
  return {
    ...snapshot,
    board: insertTaskIntoBoard(withoutDuplicate, serverTask),
  };
}

export function applyTaskFieldsUpdate(
  snapshot: WorkspaceSnapshot,
  taskId: string,
  patch: {
    title?: string;
    entryStep?: string;
    estimatedMinutes?: number;
    energyCost?: TaskEnergyCost;
    goalId?: string | null;
    dueAt?: string | null;
  },
  nowIso = new Date().toISOString(),
): WorkspaceSnapshot {
  const board = mapAllTasks(snapshot.board, (t) => {
    if (t.id !== taskId) return t;
    const goalId = patch.goalId !== undefined ? patch.goalId : t.goalId;
    return {
      ...t,
      ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
      ...(patch.entryStep !== undefined ? { entryStep: patch.entryStep.trim() } : {}),
      ...(patch.estimatedMinutes !== undefined
        ? { estimatedMinutes: patch.estimatedMinutes }
        : {}),
      ...(patch.energyCost !== undefined ? { energyCost: patch.energyCost } : {}),
      goalId,
      goalTitle:
        patch.goalId !== undefined
          ? resolveGoalTitle(snapshot.board, goalId)
          : t.goalTitle,
      ...(patch.dueAt !== undefined ? { dueAt: patch.dueAt } : {}),
      lastTouchedAt: nowIso,
    };
  });
  return { ...snapshot, board };
}

export function applyMoveTaskBucket(
  snapshot: WorkspaceSnapshot,
  taskId: string,
  nextBucket: TaskBucket,
  swapWithTaskId?: string,
  nowIso = new Date().toISOString(),
): WorkspaceSnapshot {
  const existing = findTaskInBoard(snapshot.board, taskId);
  if (!existing) return snapshot;

  const prevBucket = existing.bucket;
  if (prevBucket === nextBucket) return snapshot;

  const { board: stripped, removed, wasNow } = removeTaskFromBoard(
    snapshot.board,
    taskId,
  );
  if (!removed) return snapshot;

  let nextBoard = stripped;
  let nextStats = snapshot.focusStats;
  const maxTodayCap = nextBoard.focusProfile.maxTodayCap;
  const updatedTask: TaskDto = {
    ...removed,
    bucket: nextBucket,
    lastTouchedAt: nowIso,
    completedAt:
      nextBucket === TaskBucket.DONE
        ? nowIso
        : prevBucket === TaskBucket.DONE
          ? null
          : removed.completedAt,
  };

  // Update linked goal completedStepsCount when toggling DONE
  const adjustGoalDoneCount = (
    goals: WorkspaceSnapshot['board']['goals'],
    goalId: string | null,
    delta: number,
  ): WorkspaceSnapshot['board']['goals'] => {
    if (!goalId) return goals;
    const patch = (g: GoalDto) =>
      g.id === goalId
        ? { ...g, completedStepsCount: Math.max(0, g.completedStepsCount + delta) }
        : g;
    return {
      spotlight: goals.spotlight.map(patch),
      paused: goals.paused.map(patch),
    };
  };

  if (prevBucket === TaskBucket.DONE && nextBucket !== TaskBucket.DONE) {
    nextBoard = {
      ...nextBoard,
      goals: adjustGoalDoneCount(nextBoard.goals, updatedTask.goalId, -1),
    };
  } else if (prevBucket !== TaskBucket.DONE && nextBucket === TaskBucket.DONE) {
    nextBoard = {
      ...nextBoard,
      goals: adjustGoalDoneCount(nextBoard.goals, updatedTask.goalId, 1),
    };
  }

  if (nextBucket === TaskBucket.DONE || nextBucket === TaskBucket.LET_GO) {
    if (nextBucket === TaskBucket.DONE) {
      nextBoard = { ...nextBoard, doneToday: [updatedTask, ...nextBoard.doneToday] };
    }
    if (wasNow) {
      nextStats = clearActiveSessionIfMatchesTask(nextStats, taskId);
      if (nextBoard.todayQueue.length > 0) {
        const [promote, ...rest] = nextBoard.todayQueue;
        nextBoard = {
          ...nextBoard,
          nowTask: { ...promote, bucket: TaskBucket.NOW, lastTouchedAt: nowIso },
          todayQueue: rest,
        };
      }
    }
    return { board: recomputeFocusCap(nextBoard), focusStats: nextStats };
  }

  if (nextBucket === TaskBucket.NOW) {
    const prevNow = nextBoard.nowTask;
    let todayQueue = nextBoard.todayQueue;
    let later = nextBoard.later;
    if (prevNow) {
      nextStats = clearActiveSessionIfMatchesTask(nextStats, prevNow.id);
      if (todayQueue.length < maxTodayCap - 1) {
        todayQueue = [{ ...prevNow, bucket: TaskBucket.TODAY, lastTouchedAt: nowIso }, ...todayQueue];
      } else {
        later = [{ ...prevNow, bucket: TaskBucket.LATER, lastTouchedAt: nowIso }, ...later];
      }
    }
    nextBoard = {
      ...nextBoard,
      nowTask: updatedTask,
      todayQueue,
      later,
    };
    return { board: recomputeFocusCap(nextBoard), focusStats: nextStats };
  }

  if (nextBucket === TaskBucket.TODAY) {
    let todayQueue = nextBoard.todayQueue;
    let later = nextBoard.later;
    let nowTask = nextBoard.nowTask;
    if (wasNow) {
      nextStats = clearActiveSessionIfMatchesTask(nextStats, taskId);
    }

    if (swapWithTaskId) {
      if (nowTask?.id === swapWithTaskId) {
        nextStats = clearActiveSessionIfMatchesTask(nextStats, swapWithTaskId);
        later = [{ ...nowTask, bucket: TaskBucket.LATER, lastTouchedAt: nowIso }, ...later];
        nowTask = null;
      } else {
        const swapped = todayQueue.find((t) => t.id === swapWithTaskId);
        if (swapped) {
          todayQueue = todayQueue.filter((t) => t.id !== swapWithTaskId);
          later = [{ ...swapped, bucket: TaskBucket.LATER, lastTouchedAt: nowIso }, ...later];
        }
      }
    }

    if (!nowTask) {
      nowTask = { ...updatedTask, bucket: TaskBucket.NOW };
    } else {
      todayQueue = [...todayQueue, updatedTask];
    }

    nextBoard = { ...nextBoard, nowTask, todayQueue, later };
    return { board: recomputeFocusCap(nextBoard), focusStats: nextStats };
  }

  // LATER
  if (wasNow) {
    nextStats = clearActiveSessionIfMatchesTask(nextStats, taskId);
    if (nextBoard.todayQueue.length > 0) {
      const [promote, ...rest] = nextBoard.todayQueue;
      nextBoard = {
        ...nextBoard,
        nowTask: { ...promote, bucket: TaskBucket.NOW, lastTouchedAt: nowIso },
        todayQueue: rest,
      };
    }
  }
  nextBoard = { ...nextBoard, later: [updatedTask, ...nextBoard.later] };
  return { board: recomputeFocusCap(nextBoard), focusStats: nextStats };
}

export function applyDeleteTask(
  snapshot: WorkspaceSnapshot,
  taskId: string,
  nowIso = new Date().toISOString(),
): WorkspaceSnapshot {
  const { board: stripped, wasNow } = removeTaskFromBoard(snapshot.board, taskId);
  let nextBoard = stripped;
  let nextStats = snapshot.focusStats;
  if (wasNow) {
    nextStats = clearActiveSessionIfMatchesTask(nextStats, taskId);
    if (nextBoard.todayQueue.length > 0) {
      const [promote, ...rest] = nextBoard.todayQueue;
      nextBoard = {
        ...nextBoard,
        nowTask: { ...promote, bucket: TaskBucket.NOW, lastTouchedAt: nowIso },
        todayQueue: rest,
      };
    }
  }
  return {
    board: recomputeFocusCap(nextBoard),
    focusStats: nextStats,
  };
}

export function applyToggleMicroStep(
  snapshot: WorkspaceSnapshot,
  taskId: string,
  stepId: string,
  isDone: boolean,
): WorkspaceSnapshot {
  const board = mapAllTasks(snapshot.board, (t) => {
    if (t.id !== taskId) return t;
    return {
      ...t,
      wrapUpSteps: t.wrapUpSteps.map((s) =>
        s.id === stepId ? { ...s, isDone } : s,
      ),
    };
  });
  return { ...snapshot, board };
}

export function reconcileMicroStep(
  snapshot: WorkspaceSnapshot,
  step: MicroStepDto,
): WorkspaceSnapshot {
  const board = mapAllTasks(snapshot.board, (t) => {
    if (t.id !== step.taskId) return t;
    return {
      ...t,
      wrapUpSteps: t.wrapUpSteps.map((s) => (s.id === step.id ? step : s)),
    };
  });
  return { ...snapshot, board };
}

export function applyKeepYesterdayTask(
  snapshot: WorkspaceSnapshot,
  taskId: string,
  nowIso = new Date().toISOString(),
): WorkspaceSnapshot {
  return {
    ...snapshot,
    board: {
      ...mapAllTasks(snapshot.board, (t) =>
        t.id === taskId ? { ...t, lastTouchedAt: nowIso } : t,
      ),
      staleYesterday: snapshot.board.staleYesterday.filter((t) => t.id !== taskId),
    },
  };
}

export function applySweepStaleTasks(
  snapshot: WorkspaceSnapshot,
  action: StaleSweepAction,
  taskIds?: string[],
  nowIso = new Date().toISOString(),
): WorkspaceSnapshot {
  const targets = snapshot.board.staleYesterday.filter(
    (t) => !taskIds || taskIds.includes(t.id),
  );
  if (targets.length === 0) return snapshot;

  let current = snapshot;
  const targetIds = new Set(targets.map((t) => t.id));

  if (action === StaleSweepAction.KEEP_TODAY) {
    return {
      ...current,
      board: {
        ...mapAllTasks(current.board, (t) =>
          targetIds.has(t.id) ? { ...t, lastTouchedAt: nowIso } : t,
        ),
        staleYesterday: current.board.staleYesterday.filter(
          (t) => !targetIds.has(t.id),
        ),
      },
    };
  }

  for (const t of targets) {
    if (action === StaleSweepAction.MOVE_LATER) {
      current = applyMoveTaskBucket(current, t.id, TaskBucket.LATER, undefined, nowIso);
    } else if (action === StaleSweepAction.LET_GO) {
      current = applyMoveTaskBucket(current, t.id, TaskBucket.LET_GO, undefined, nowIso);
    } else if (action === StaleSweepAction.ARCHIVE_TO_MEMORY) {
      current = applyMoveTaskBucket(current, t.id, TaskBucket.LET_GO, undefined, nowIso);
      const note: MemoryNoteDto = {
        id: `temp-stale-${t.id}`,
        title: t.title,
        body: null,
        url: null,
        kind: MemoryNoteKind.IDEA,
        tags: [],
        goalId: t.goalId,
        goalTitle: t.goalTitle,
        linkedTaskId: null,
        linkedTaskTitle: null,
        promotedTaskId: null,
        isPinned: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      current = applyParkNote(current, note);
    }
  }

  return current;
}

// ---------------------------------------------------------------------------
// Save Points & Focus Sessions
// ---------------------------------------------------------------------------

export function applySavePoint(
  snapshot: WorkspaceSnapshot,
  savePoint: SavePointDto,
): WorkspaceSnapshot {
  const board = {
    ...mapAllTasks(snapshot.board, (t) =>
      t.id === savePoint.taskId ? { ...t, latestSavePoint: savePoint } : t,
    ),
    latestWorkspaceSavePoint: savePoint,
  };
  return { ...snapshot, board };
}

export function makeOptimisticFocusSession(
  snapshot: WorkspaceSnapshot,
  tempId: string,
  payload: {
    taskId?: string;
    freeSession?: boolean;
    mode: FocusSessionMode;
    plannedSeconds?: number;
    targetEndAt?: string | null;
    anchorLabel?: string | null;
  },
  nowIso = new Date().toISOString(),
): FocusSessionDto {
  const task = !payload.freeSession
    ? (payload.taskId
        ? findTaskInBoard(snapshot.board, payload.taskId)
        : snapshot.board.nowTask)
    : null;
  const plannedSeconds =
    payload.mode === FocusSessionMode.OPEN
      ? null
      : (payload.plannedSeconds ??
        (payload.mode === FocusSessionMode.SPARK ? 120 : 1500));

  return {
    id: tempId,
    taskId: task?.id ?? null,
    taskTitle: task?.title ?? null,
    goalId: task?.goalId ?? null,
    goalTitle: task?.goalTitle ?? null,
    mode: payload.mode,
    status: FocusSessionStatus.ACTIVE,
    plannedSeconds,
    actualSeconds: 0,
    totalPausedSeconds: 0,
    startedAt: nowIso,
    pausedAt: null,
    endedAt: null,
    targetEndAt: payload.targetEndAt ?? null,
    anchorLabel: payload.anchorLabel ?? null,
    needsDurationConfirm: false,
  };
}

export function applySetActiveSession(
  snapshot: WorkspaceSnapshot,
  session: FocusSessionDto | null,
): WorkspaceSnapshot {
  return {
    ...snapshot,
    focusStats: {
      ...snapshot.focusStats,
      activeSession: session,
    },
  };
}

export function applyPauseSession(
  snapshot: WorkspaceSnapshot,
  nowIso = new Date().toISOString(),
): WorkspaceSnapshot {
  const active = snapshot.focusStats.activeSession;
  if (!active || active.status === FocusSessionStatus.PAUSED) return snapshot;
  return applySetActiveSession(snapshot, {
    ...active,
    status: FocusSessionStatus.PAUSED,
    pausedAt: nowIso,
  });
}

export function applyResumeSession(
  snapshot: WorkspaceSnapshot,
  nowMs = Date.now(),
): WorkspaceSnapshot {
  const active = snapshot.focusStats.activeSession;
  if (!active || active.status !== FocusSessionStatus.PAUSED) return snapshot;
  const pausedMs = active.pausedAt ? new Date(active.pausedAt).getTime() : nowMs;
  const addedPause = Math.max(0, Math.floor((nowMs - pausedMs) / 1000));
  return applySetActiveSession(snapshot, {
    ...active,
    status: FocusSessionStatus.ACTIVE,
    pausedAt: null,
    totalPausedSeconds: active.totalPausedSeconds + addedPause,
  });
}

export function applyExtendSession(
  snapshot: WorkspaceSnapshot,
  opts: { addSeconds?: number; switchToOpen?: boolean },
  nowMs = Date.now(),
): WorkspaceSnapshot {
  const base = applyResumeSession(snapshot, nowMs);
  const active = base.focusStats.activeSession;
  if (!active) return base;
  if (opts.switchToOpen) {
    return applySetActiveSession(base, {
      ...active,
      mode: FocusSessionMode.OPEN,
      plannedSeconds: null,
      targetEndAt: null,
      anchorLabel: null,
      status: FocusSessionStatus.ACTIVE,
      pausedAt: null,
    });
  }
  const startMs = new Date(active.startedAt).getTime();
  const elapsed = Math.max(
    0,
    Math.floor((nowMs - startMs) / 1000) - active.totalPausedSeconds,
  );
  const currentRemaining = active.targetEndAt
    ? Math.max(0, Math.floor((new Date(active.targetEndAt).getTime() - nowMs) / 1000))
    : Math.max(0, (active.plannedSeconds ?? 0) - elapsed);
  const add = opts.addSeconds ?? 900;
  const newRemaining = Math.max(60, currentRemaining + add);
  return applySetActiveSession(base, {
    ...active,
    mode: FocusSessionMode.TIMED,
    plannedSeconds: Math.min(43_200, elapsed + newRemaining),
    targetEndAt: null,
    anchorLabel: null,
    status: FocusSessionStatus.ACTIVE,
    pausedAt: null,
  });
}

export function applyFinishSessionOptimistic(
  snapshot: WorkspaceSnapshot,
): WorkspaceSnapshot {
  return applySetActiveSession(snapshot, null);
}

export function reconcileFinishedSession(
  snapshot: WorkspaceSnapshot,
  finished: FocusSessionDto,
): WorkspaceSnapshot {
  const addedMinutes =
    finished.actualSeconds >= 60
      ? Math.max(1, Math.round(finished.actualSeconds / 60))
      : 0;
  return {
    ...snapshot,
    focusStats: {
      ...snapshot.focusStats,
      activeSession: null,
      todayMinutes: snapshot.focusStats.todayMinutes + addedMinutes,
      todaySessionsCount:
        snapshot.focusStats.todaySessionsCount + (addedMinutes > 0 ? 1 : 0),
    },
  };
}

// ---------------------------------------------------------------------------
// Goals & Recurring Steps
// ---------------------------------------------------------------------------

export function makeOptimisticGoal(
  snapshot: WorkspaceSnapshot,
  tempId: string,
  payload: { title: string; horizon: GoalHorizon; targetAt?: string | null },
  nowIso = new Date().toISOString(),
): GoalDto {
  const cap = snapshot.board.focusProfile.maxSpotlightGoals;
  const status =
    snapshot.board.goals.spotlight.length < cap
      ? GoalStatus.SPOTLIGHT
      : GoalStatus.PAUSED;
  return {
    id: tempId,
    title: payload.title.trim(),
    horizon: payload.horizon,
    status,
    targetAt: payload.targetAt ?? null,
    checkpointAt: null,
    completedStepsCount: 0,
    openTasksCount: 0,
    linkedNotesCount: 0,
    recurringSteps: [],
    createdAt: nowIso,
  };
}

export function applyCreateGoal(
  snapshot: WorkspaceSnapshot,
  goal: GoalDto,
): WorkspaceSnapshot {
  const key = goal.status === GoalStatus.SPOTLIGHT ? 'spotlight' : 'paused';
  return {
    ...snapshot,
    board: {
      ...snapshot.board,
      goals: {
        ...snapshot.board.goals,
        [key]: [...snapshot.board.goals[key], goal],
      },
    },
  };
}

export function reconcileGoal(
  snapshot: WorkspaceSnapshot,
  serverGoal: GoalDto,
  replaceId?: string,
): WorkspaceSnapshot {
  const removeId = replaceId ?? serverGoal.id;
  const spotlight = snapshot.board.goals.spotlight.filter(
    (g) => g.id !== removeId && g.id !== serverGoal.id,
  );
  const paused = snapshot.board.goals.paused.filter(
    (g) => g.id !== removeId && g.id !== serverGoal.id,
  );
  if (serverGoal.status === GoalStatus.SPOTLIGHT) {
    spotlight.push(serverGoal);
  } else if (serverGoal.status === GoalStatus.PAUSED) {
    paused.push(serverGoal);
  }
  const board = mapAllTasks(
    { ...snapshot.board, goals: { spotlight, paused } },
    (t) => (t.goalId === serverGoal.id ? { ...t, goalTitle: serverGoal.title } : t),
  );
  return { ...snapshot, board };
}

export function applyUpdateGoal(
  snapshot: WorkspaceSnapshot,
  goalId: string,
  payload: {
    title?: string;
    horizon?: GoalHorizon;
    targetAt?: string | null;
    status?: GoalStatus;
    swapWithGoalId?: string;
  },
): WorkspaceSnapshot {
  let spotlight = [...snapshot.board.goals.spotlight];
  let paused = [...snapshot.board.goals.paused];

  const findGoal = () =>
    spotlight.find((g) => g.id === goalId) ?? paused.find((g) => g.id === goalId);
  const target = findGoal();
  if (!target) return snapshot;

  const updated: GoalDto = {
    ...target,
    ...(payload.title !== undefined ? { title: payload.title.trim() } : {}),
    ...(payload.horizon !== undefined ? { horizon: payload.horizon } : {}),
    ...(payload.targetAt !== undefined ? { targetAt: payload.targetAt } : {}),
    ...(payload.status !== undefined ? { status: payload.status } : {}),
  };

  spotlight = spotlight.filter((g) => g.id !== goalId);
  paused = paused.filter((g) => g.id !== goalId);

  if (payload.swapWithGoalId) {
    const swapped = spotlight.find((g) => g.id === payload.swapWithGoalId);
    if (swapped) {
      spotlight = spotlight.filter((g) => g.id !== payload.swapWithGoalId);
      paused = [{ ...swapped, status: GoalStatus.PAUSED }, ...paused];
    }
  }

  if (updated.status === GoalStatus.SPOTLIGHT) {
    spotlight.push(updated);
  } else if (updated.status === GoalStatus.PAUSED) {
    paused.push(updated);
  }

  const board = mapAllTasks(
    { ...snapshot.board, goals: { spotlight, paused } },
    (t) =>
      payload.title !== undefined && t.goalId === goalId
        ? { ...t, goalTitle: updated.title }
        : t,
  );
  return { ...snapshot, board };
}

export function applyDeleteGoal(
  snapshot: WorkspaceSnapshot,
  goalId: string,
): WorkspaceSnapshot {
  const board = mapAllTasks(
    {
      ...snapshot.board,
      goals: {
        spotlight: snapshot.board.goals.spotlight.filter((g) => g.id !== goalId),
        paused: snapshot.board.goals.paused.filter((g) => g.id !== goalId),
      },
    },
    (t) => (t.goalId === goalId ? { ...t, goalId: null, goalTitle: null } : t),
  );
  return { ...snapshot, board };
}

function mapGoals(
  board: WorkspaceSnapshot['board'],
  mapper: (g: GoalDto) => GoalDto,
): WorkspaceSnapshot['board'] {
  return {
    ...board,
    goals: {
      spotlight: board.goals.spotlight.map(mapper),
      paused: board.goals.paused.map(mapper),
    },
  };
}

export function applyCreateRecurringStep(
  snapshot: WorkspaceSnapshot,
  goalId: string,
  tempStep: RecurringStepDto,
): WorkspaceSnapshot {
  return {
    ...snapshot,
    board: mapGoals(snapshot.board, (g) =>
      g.id === goalId
        ? { ...g, recurringSteps: [...g.recurringSteps, tempStep] }
        : g,
    ),
  };
}

export function reconcileRecurringStep(
  snapshot: WorkspaceSnapshot,
  goalId: string,
  step: RecurringStepDto,
  replaceId?: string,
): WorkspaceSnapshot {
  const removeId = replaceId ?? step.id;
  return {
    ...snapshot,
    board: mapGoals(snapshot.board, (g) => {
      if (g.id !== goalId) return g;
      const filtered = g.recurringSteps.filter(
        (s) => s.id !== removeId && s.id !== step.id,
      );
      return { ...g, recurringSteps: [...filtered, step] };
    }),
  };
}

export function applyUpdateRecurringStep(
  snapshot: WorkspaceSnapshot,
  goalId: string,
  stepId: string,
  patch: { title?: string; cadence?: RecurrenceCadence; isActive?: boolean },
): WorkspaceSnapshot {
  return {
    ...snapshot,
    board: mapGoals(snapshot.board, (g) =>
      g.id === goalId
        ? {
            ...g,
            recurringSteps: g.recurringSteps.map((s) =>
              s.id === stepId ? { ...s, ...patch } : s,
            ),
          }
        : g,
    ),
  };
}

export function applyDeleteRecurringStep(
  snapshot: WorkspaceSnapshot,
  goalId: string,
  stepId: string,
): WorkspaceSnapshot {
  return {
    ...snapshot,
    board: mapGoals(snapshot.board, (g) =>
      g.id === goalId
        ? {
            ...g,
            recurringSteps: g.recurringSteps.filter((s) => s.id !== stepId),
          }
        : g,
    ),
  };
}

// ---------------------------------------------------------------------------
// Memory Vault
// ---------------------------------------------------------------------------

export function makeOptimisticNote(
  snapshot: WorkspaceSnapshot,
  tempId: string,
  payload: {
    title?: string;
    body?: string | null;
    url?: string | null;
    goalId?: string | null;
  },
  nowIso = new Date().toISOString(),
): MemoryNoteDto {
  const cleanUrl = payload.url?.trim() || null;
  const cleanTitle = payload.title?.trim() || cleanUrl || 'مذكرة جديدة';
  return {
    id: tempId,
    title: cleanTitle,
    body: payload.body ?? null,
    url: cleanUrl,
    kind: cleanUrl ? MemoryNoteKind.LINK : MemoryNoteKind.NOTE,
    tags: [],
    goalId: payload.goalId ?? null,
    goalTitle: resolveGoalTitle(snapshot.board, payload.goalId),
    linkedTaskId: null,
    linkedTaskTitle: null,
    promotedTaskId: null,
    isPinned: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function applyParkNote(
  snapshot: WorkspaceSnapshot,
  note: MemoryNoteDto,
): WorkspaceSnapshot {
  const nextNotes = sortMemoryNotes([note, ...snapshot.board.memoryNotes]);
  return {
    ...snapshot,
    board: {
      ...snapshot.board,
      memoryNotes: nextNotes,
      parkingLot: nextNotes,
    },
  };
}

export function reconcileNote(
  snapshot: WorkspaceSnapshot,
  serverNote: MemoryNoteDto,
  replaceId?: string,
): WorkspaceSnapshot {
  const removeId = replaceId ?? serverNote.id;
  const filtered = snapshot.board.memoryNotes.filter(
    (n) => n.id !== removeId && n.id !== serverNote.id,
  );
  const nextNotes = sortMemoryNotes([serverNote, ...filtered]);
  return {
    ...snapshot,
    board: {
      ...snapshot.board,
      memoryNotes: nextNotes,
      parkingLot: nextNotes,
    },
  };
}

export function applyUpdateNote(
  snapshot: WorkspaceSnapshot,
  noteId: string,
  patch: {
    title?: string;
    body?: string | null;
    url?: string | null;
    goalId?: string | null;
    isPinned?: boolean;
  },
  nowIso = new Date().toISOString(),
): WorkspaceSnapshot {
  const updated = snapshot.board.memoryNotes.map((n) => {
    if (n.id !== noteId) return n;
    const goalId = patch.goalId !== undefined ? patch.goalId : n.goalId;
    return {
      ...n,
      ...patch,
      goalId,
      goalTitle:
        patch.goalId !== undefined
          ? resolveGoalTitle(snapshot.board, goalId)
          : n.goalTitle,
      updatedAt: nowIso,
    };
  });
  const sorted = sortMemoryNotes(updated);
  return {
    ...snapshot,
    board: {
      ...snapshot.board,
      memoryNotes: sorted,
      parkingLot: sorted,
    },
  };
}

export function applyDeleteNote(
  snapshot: WorkspaceSnapshot,
  noteId: string,
): WorkspaceSnapshot {
  const nextNotes = snapshot.board.memoryNotes.filter((n) => n.id !== noteId);
  return {
    ...snapshot,
    board: {
      ...snapshot.board,
      memoryNotes: nextNotes,
      parkingLot: nextNotes,
    },
  };
}

export function reconcilePromotedCapture(
  snapshot: WorkspaceSnapshot,
  captureId: string,
  createdTask: TaskDto,
): WorkspaceSnapshot {
  const withTask = insertTaskIntoBoard(snapshot.board, createdTask);
  const nextNotes = withTask.memoryNotes.map((n) =>
    n.id === captureId
      ? {
          ...n,
          promotedTaskId: createdTask.id,
          linkedTaskId: createdTask.id,
          linkedTaskTitle: createdTask.title,
        }
      : n,
  );
  return {
    ...snapshot,
    board: {
      ...withTask,
      memoryNotes: nextNotes,
      parkingLot: nextNotes,
    },
  };
}

// ---------------------------------------------------------------------------
// Night Brief
// ---------------------------------------------------------------------------

export function applyUpsertNightBrief(
  snapshot: WorkspaceSnapshot,
  brief: NightBriefDto,
): WorkspaceSnapshot {
  return {
    ...snapshot,
    board: {
      ...snapshot.board,
      pendingNightBrief: brief,
    },
  };
}

export function makeOptimisticNightBrief(
  snapshot: WorkspaceSnapshot,
  tempId: string,
  payload: {
    taskId?: string | null;
    firstMoveTitle?: string;
    morningEnergy: MorningEnergy;
  },
  nowIso = new Date().toISOString(),
): NightBriefDto {
  const task = payload.taskId
    ? findTaskInBoard(snapshot.board, payload.taskId)
    : null;
  return {
    id: tempId,
    targetLogicalDate: nowIso.slice(0, 10),
    taskId: payload.taskId ?? null,
    firstMoveTitle: payload.firstMoveTitle?.trim() || task?.title || 'أول خطوة غداً',
    morningEnergy: payload.morningEnergy,
    appliedAt: null,
    createdAt: nowIso,
  };
}

export function applyClearNightBrief(
  snapshot: WorkspaceSnapshot,
): WorkspaceSnapshot {
  return {
    ...snapshot,
    board: {
      ...snapshot.board,
      pendingNightBrief: null,
    },
  };
}
