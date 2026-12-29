import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CoachingTone,
  EnergyState,
  FocusSessionMode,
  FocusSessionStatus,
  GoalHorizon,
  GoalStatus,
  MemoryNoteKind,
  SensoryTheme,
  SoundscapeType,
  TaskBucket,
  TaskEnergyCost,
  VisualTimerStyle,
  WorkweekPreset,
  type CockpitBoardDto,
  type FocusStatsDto,
  type GoalDto,
  type MemoryNoteDto,
  type TaskDto,
} from '@adhd-sec-brain/shared';
import {
  OptimisticWorkspaceEngine,
  createTempId,
  isTempId,
  type WorkspaceSnapshot,
} from '../src/lib/optimistic-workspace-engine';
import {
  applyClearNightBrief,
  applyCreateGoal,
  applyCreateRecurringStep,
  applyCreateTask,
  applyDeleteGoal,
  applyDeleteNote,
  applyDeleteRecurringStep,
  applyDeleteTask,
  applyEnergySelection,
  applyExtendSession,
  applyFinishSessionOptimistic,
  applyKeepYesterdayTask,
  applyMoveTaskBucket,
  applyParkNote,
  applyPauseSession,
  applyProfilePatch,
  applyResumeSession,
  applySavePoint,
  applySetActiveSession,
  applySweepStaleTasks,
  applyTaskFieldsUpdate,
  applyToggleMicroStep,
  applyUpdateGoal,
  applyUpdateNote,
  applyUpdateRecurringStep,
  applyUpsertNightBrief,
  makeOptimisticFocusSession,
  makeOptimisticGoal,
  makeOptimisticNightBrief,
  makeOptimisticNote,
  makeOptimisticTask,
  reconcileEnergyProfile,
  reconcileFinishedSession,
  reconcileGoal,
  reconcileNote,
  reconcilePromotedCapture,
  reconcileTask,
} from '../src/lib/workspace-reducers';
import {
  MorningEnergy,
  RecurrenceCadence,
  StaleSweepAction,
} from '@adhd-sec-brain/shared';

function makeTask(overrides: Partial<TaskDto> = {}): TaskDto {
  return {
    id: overrides.id ?? 'task-1',
    goalId: overrides.goalId ?? null,
    goalTitle: overrides.goalTitle ?? null,
    recurringStepId: overrides.recurringStepId ?? null,
    isRecurring: overrides.isRecurring ?? false,
    title: overrides.title ?? 'مهمة تجريبية',
    bucket: overrides.bucket ?? TaskBucket.NOW,
    entryStep: overrides.entryStep ?? 'افتح الملف لمدة دقيقتين',
    estimatedMinutes: overrides.estimatedMinutes ?? 15,
    energyCost: overrides.energyCost ?? TaskEnergyCost.LOW,
    dueAt: overrides.dueAt ?? null,
    checkpointAt: overrides.checkpointAt ?? null,
    sortOrder: overrides.sortOrder ?? 0,
    lastTouchedAt: overrides.lastTouchedAt ?? '2026-12-20T10:00:00.000Z',
    completedAt: overrides.completedAt ?? null,
    createdAt: overrides.createdAt ?? '2026-12-20T10:00:00.000Z',
    wrapUpSteps: overrides.wrapUpSteps ?? [],
    latestSavePoint: overrides.latestSavePoint ?? null,
    linkedNotes: overrides.linkedNotes ?? [],
  };
}

function makeGoal(overrides: Partial<GoalDto> = {}): GoalDto {
  return {
    id: overrides.id ?? 'goal-1',
    title: overrides.title ?? 'هدف تجريبي',
    horizon: overrides.horizon ?? GoalHorizon.SHORT,
    status: overrides.status ?? GoalStatus.SPOTLIGHT,
    targetAt: overrides.targetAt ?? null,
    checkpointAt: overrides.checkpointAt ?? null,
    completedStepsCount: overrides.completedStepsCount ?? 0,
    openTasksCount: overrides.openTasksCount ?? 1,
    linkedNotesCount: overrides.linkedNotesCount ?? 0,
    recurringSteps: overrides.recurringSteps ?? [],
    createdAt: overrides.createdAt ?? '2026-12-20T10:00:00.000Z',
  };
}

function makeNote(overrides: Partial<MemoryNoteDto> = {}): MemoryNoteDto {
  return {
    id: overrides.id ?? 'note-1',
    title: overrides.title ?? 'ملاحظة',
    body: overrides.body ?? null,
    url: overrides.url ?? null,
    kind: overrides.kind ?? MemoryNoteKind.NOTE,
    tags: overrides.tags ?? [],
    goalId: overrides.goalId ?? null,
    goalTitle: overrides.goalTitle ?? null,
    linkedTaskId: overrides.linkedTaskId ?? null,
    linkedTaskTitle: overrides.linkedTaskTitle ?? null,
    promotedTaskId: overrides.promotedTaskId ?? null,
    isPinned: overrides.isPinned ?? false,
    createdAt: overrides.createdAt ?? '2026-12-20T10:00:00.000Z',
    updatedAt: overrides.updatedAt ?? '2026-12-20T10:00:00.000Z',
  };
}

function makeSnapshot(overrides?: {
  board?: Partial<CockpitBoardDto>;
  focusStats?: Partial<FocusStatsDto>;
}): WorkspaceSnapshot {
  const board: CockpitBoardDto = {
    focusProfile: {
      coachingTone: CoachingTone.WARM,
      sensoryTheme: SensoryTheme.OBSIDIAN,
      timerStyle: VisualTimerStyle.DISK,
      soundscape: SoundscapeType.BROWN,
      autoPlayAudioOnFocus: false,
      defaultFocusMinutes: 25,
      hyperfocusCheckMinutes: 45,
      eveningWindDownHour: 21,
      logicalDayStartHour: 4,
      workweekPreset: WorkweekPreset.SUN_THU,
      maxTodayCap: 3,
      maxSpotlightGoals: 3,
      currentEnergy: EnergyState.STEADY,
      currentEnergyUpdatedAt: '2026-12-20T10:00:00.000Z',
      dopamineMenu: [],
      notificationsEnabled: true,
      onboardingCompleted: true,
      prayerPresetEnabled: true,
      prayerCityKey: null,
      prayerLat: null,
      prayerLng: null,
      prayerCalcMethod: null,
      prayerBufferMinutes: 5,
    },
    nowTask: makeTask({ id: 'task-now', bucket: TaskBucket.NOW }),
    todayQueue: [makeTask({ id: 'task-today-1', bucket: TaskBucket.TODAY, sortOrder: 1 })],
    later: [makeTask({ id: 'task-later-1', bucket: TaskBucket.LATER, sortOrder: 2 })],
    doneToday: [],
    parkingLot: [makeNote({ id: 'note-1' })],
    memoryNotes: [makeNote({ id: 'note-1' })],
    recentDumps: [],
    goals: {
      spotlight: [makeGoal({ id: 'goal-1' })],
      paused: [],
    },
    upcomingCheckpoints: [],
    staleYesterday: [],
    latestWorkspaceSavePoint: null,
    focusCapCount: 2,
    focusCapMax: 3,
    spotlightGoalsCapMax: 3,
    needsDailyLaunch: false,
    daysSinceLastActivity: 0,
    activeNightBrief: null,
    pendingNightBrief: null,
    ...overrides?.board,
  };

  const focusStats: FocusStatsDto = {
    activeSession: null,
    todayMinutes: 10,
    todaySessionsCount: 1,
    activeDaysLast7: 3,
    peakWindowLabelAr: null,
    isCurrentlyPeakWindow: false,
    last7Days: [],
    byGoal: [],
    recentSessions: [],
    ...overrides?.focusStats,
  };

  return { board, focusStats };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

test('Slice 1: hydrate + immediate 0ms optimistic update + DTO reconciliation without full refresh', async () => {
  let notFoundRefreshed = 0;
  const engine = new OptimisticWorkspaceEngine({
    onNotFoundRefresh: () => {
      notFoundRefreshed += 1;
    },
  });
  const initial = makeSnapshot();
  engine.hydrate(initial);

  const req = deferred<CockpitBoardDto['focusProfile']>();

  const op = engine.runOptimistic({
    apply: (snap) => applyEnergySelection(snap, EnergyState.FLOW),
    request: () => req.promise,
    reconcile: (snap, profile) => reconcileEnergyProfile(snap, profile),
    errorMessage: 'تعذر تحديث الطاقة',
  });

  // Immediately visible at 0ms
  assert.equal(engine.getSnapshot().board?.focusProfile.currentEnergy, EnergyState.FLOW);
  assert.equal(engine.getSnapshot().pendingCount, 1);

  req.resolve({
    ...initial.board.focusProfile,
    currentEnergy: EnergyState.FLOW,
    currentEnergyUpdatedAt: '2026-12-20T12:00:00.000Z',
  });
  await op;

  assert.equal(engine.getSnapshot().board?.focusProfile.currentEnergy, EnergyState.FLOW);
  assert.equal(
    engine.getSnapshot().board?.focusProfile.currentEnergyUpdatedAt,
    '2026-12-20T12:00:00.000Z',
  );
  assert.equal(engine.getSnapshot().pendingCount, 0);
  assert.equal(notFoundRefreshed, 0);
});

test('Slice 2: concurrent mutations — A fails while B stays intact + error toast retry works', async () => {
  const engine = new OptimisticWorkspaceEngine();
  engine.hydrate(makeSnapshot());

  const reqA = deferred<TaskDto>();
  const reqB = deferred<MemoryNoteDto>();
  let aAttempts = 0;

  const opA = engine.runOptimistic({
    apply: (snap) => applyTaskFieldsUpdate(snap, 'task-now', { title: 'عنوان جديد' }),
    request: () => {
      aAttempts += 1;
      if (aAttempts === 1) return reqA.promise;
      return Promise.resolve(makeTask({ id: 'task-now', title: 'عنوان جديد' }));
    },
    reconcile: (snap, task) => reconcileTask(snap, task),
    errorMessage: 'تعذر تحديث المهمة',
  });

  const opB = engine.runOptimistic({
    apply: (snap) => applyUpdateNote(snap, 'note-1', { isPinned: true }),
    request: () => reqB.promise,
    reconcile: (snap, note) => reconcileNote(snap, note),
    errorMessage: 'تعذر تثبيت المذكرة',
  });

  assert.equal(engine.getSnapshot().board?.nowTask?.title, 'عنوان جديد');
  assert.equal(engine.getSnapshot().board?.memoryNotes[0]?.isPinned, true);
  assert.equal(engine.getSnapshot().pendingCount, 2);

  // A fails while B is still in flight
  reqA.reject(new Error('انقطع الاتصال'));
  const resA = await opA;
  assert.equal(resA.ok, false);

  // A rolled back cleanly, B stays applied!
  assert.equal(engine.getSnapshot().board?.nowTask?.title, 'مهمة تجريبية');
  assert.equal(engine.getSnapshot().board?.memoryNotes[0]?.isPinned, true);
  assert.equal(engine.getSnapshot().pendingCount, 1);

  // Calm error toast queued with retry
  const errToast = engine.getSnapshot().toasts[0];
  assert.equal(errToast?.variant, 'error');
  assert.equal(errToast?.message, 'انقطع الاتصال');
  assert.ok(errToast?.retry);

  // B succeeds
  reqB.resolve(makeNote({ id: 'note-1', isPinned: true }));
  await opB;
  assert.equal(engine.getSnapshot().pendingCount, 0);
  assert.equal(engine.getSnapshot().board?.memoryNotes[0]?.isPinned, true);

  // One-tap retry replays A and succeeds
  await errToast.retry!();
  assert.equal(aAttempts, 2);
  assert.equal(engine.getSnapshot().board?.nowTask?.title, 'عنوان جديد');
});

test('Slice 3: monotonic epoch guard rejects stale GET responses while force applies', async () => {
  const engine = new OptimisticWorkspaceEngine();
  engine.hydrate(makeSnapshot());

  const staleEpoch = engine.beginSync();

  const req = deferred<CockpitBoardDto['focusProfile']>();
  const op = engine.runOptimistic({
    apply: (snap) => applyEnergySelection(snap, EnergyState.HEAVY),
    request: () => req.promise,
    reconcile: (snap, profile) => reconcileEnergyProfile(snap, profile),
    errorMessage: 'فشل',
  });

  // Stale GET started before mutation must be rejected
  const staleSnap = makeSnapshot();
  staleSnap.board.focusProfile.currentEnergy = EnergyState.FLOW;
  assert.equal(engine.commitSync(staleSnap, staleEpoch), false);
  assert.equal(engine.getSnapshot().board?.focusProfile.currentEnergy, EnergyState.HEAVY);

  req.resolve({ ...staleSnap.board.focusProfile, currentEnergy: EnergyState.HEAVY });
  await op;

  // Forced sync overrides regardless of epoch
  const forcedSnap = makeSnapshot();
  forcedSnap.board.focusProfile.currentEnergy = EnergyState.FLOW;
  assert.equal(engine.commitSync(forcedSnap, staleEpoch, true), true);
  assert.equal(engine.getSnapshot().board?.focusProfile.currentEnergy, EnergyState.FLOW);
});

test('Slice 4: temp-ID creates + Focus Session start -> pause -> finish promise chaining', async () => {
  const engine = new OptimisticWorkspaceEngine();
  engine.hydrate(makeSnapshot());

  // Task create with temp ID
  const tempTaskId = createTempId('task');
  assert.equal(isTempId(tempTaskId), true);
  const taskReq = deferred<TaskDto>();
  const taskOp = engine.runOptimistic({
    apply: (snap) =>
      applyCreateTask(snap, makeOptimisticTask(snap, tempTaskId, { title: 'مهمة فورية' })),
    request: () => taskReq.promise,
    reconcile: (snap, serverTask) => reconcileTask(snap, serverTask, tempTaskId),
    errorMessage: 'تعذر إضافة المهمة',
  });

  assert.ok(engine.getSnapshot().board?.todayQueue.some((t) => t.id === tempTaskId));
  taskReq.resolve(makeTask({ id: 'uuid-task-99', title: 'مهمة فورية', bucket: TaskBucket.TODAY }));
  await taskOp;
  assert.equal(engine.getSnapshot().board?.todayQueue.some((t) => t.id === tempTaskId), false);
  assert.ok(engine.getSnapshot().board?.todayQueue.some((t) => t.id === 'uuid-task-99'));

  // Focus session start -> pause chained behind in-flight start
  const tempSessionId = createTempId('session');
  const startReq = deferred<NonNullable<FocusStatsDto['activeSession']>>();
  const pauseReq = deferred<NonNullable<FocusStatsDto['activeSession']>>();
  let pausedWithId: string | null = null;

  const startOp = engine.startSessionOptimistic({
    tempSessionId,
    apply: (snap) =>
      applySetActiveSession(
        snap,
        makeOptimisticFocusSession(snap, tempSessionId, {
          mode: FocusSessionMode.TIMED,
          plannedSeconds: 1500,
        }),
      ),
    request: () => startReq.promise,
    reconcile: (snap, session) => applySetActiveSession(snap, session),
    errorMessage: 'تعذر بدء الجلسة',
  });

  assert.equal(engine.getSnapshot().focusStats?.activeSession?.id, tempSessionId);
  assert.equal(
    engine.getSnapshot().focusStats?.activeSession?.status,
    FocusSessionStatus.ACTIVE,
  );

  // Immediately pause using the temp session ID before start resolves
  const pauseOp = engine.runSessionMutation({
    sessionId: tempSessionId,
    apply: (snap) => applyPauseSession(snap),
    request: (resolvedId) => {
      pausedWithId = resolvedId;
      return pauseReq.promise;
    },
    reconcile: (snap, session) => applySetActiveSession(snap, session),
    errorMessage: 'تعذر الإيقاف المؤقت',
  });

  assert.equal(
    engine.getSnapshot().focusStats?.activeSession?.status,
    FocusSessionStatus.PAUSED,
  );
  assert.equal(pausedWithId, null); // Waiting for real session ID!

  const realSession = {
    id: 'uuid-session-1',
    taskId: 'task-now',
    taskTitle: 'مهمة تجريبية',
    goalId: null,
    goalTitle: null,
    mode: FocusSessionMode.TIMED,
    status: FocusSessionStatus.ACTIVE,
    plannedSeconds: 1500,
    actualSeconds: 0,
    totalPausedSeconds: 0,
    startedAt: '2026-12-20T12:00:00.000Z',
    pausedAt: null,
    endedAt: null,
    targetEndAt: null,
    anchorLabel: null,
    needsDurationConfirm: false,
  };
  startReq.resolve(realSession);
  await startOp;
  await Promise.resolve();

  assert.equal(pausedWithId, 'uuid-session-1');
  pauseReq.resolve({
    ...realSession,
    status: FocusSessionStatus.PAUSED,
    pausedAt: '2026-12-20T12:01:00.000Z',
  });
  await pauseOp;
  assert.equal(engine.getSnapshot().focusStats?.activeSession?.id, 'uuid-session-1');
  assert.equal(
    engine.getSnapshot().focusStats?.activeSession?.status,
    FocusSessionStatus.PAUSED,
  );

  // If start fails, chained pause rolls back cleanly without hitting pause endpoint
  const failTempId = createTempId('session');
  const failStartReq = deferred<NonNullable<FocusStatsDto['activeSession']>>();
  let failPauseCalled = false;

  const failStartOp = engine.startSessionOptimistic({
    tempSessionId: failTempId,
    apply: (snap) =>
      applySetActiveSession(
        snap,
        makeOptimisticFocusSession(snap, failTempId, {
          mode: FocusSessionMode.SPARK,
          plannedSeconds: 120,
        }),
      ),
    request: () => failStartReq.promise,
    reconcile: (snap, session) => applySetActiveSession(snap, session),
    errorMessage: 'تعذر بدء الشرارة',
  });

  const failPauseOp = engine.runSessionMutation({
    sessionId: failTempId,
    apply: (snap) => applyPauseSession(snap),
    request: () => {
      failPauseCalled = true;
      return Promise.reject(new Error('should not run'));
    },
    reconcile: (snap, session) => applySetActiveSession(snap, session),
    errorMessage: 'تعذر الإيقاف',
  });

  failStartReq.reject(new Error('server down'));
  await Promise.all([failStartOp, failPauseOp]);
  assert.equal(failPauseCalled, false);
  assert.equal(engine.getSnapshot().focusStats?.activeSession?.id, 'uuid-session-1');
});

test('Slice 5: task completion/deletion/promotion backend parity', () => {
  const initial = makeSnapshot({
    focusStats: {
      activeSession: {
        id: 'sess-1',
        taskId: 'task-now',
        taskTitle: 'مهمة تجريبية',
        goalId: null,
        goalTitle: null,
        mode: FocusSessionMode.TIMED,
        status: FocusSessionStatus.ACTIVE,
        plannedSeconds: 1500,
        actualSeconds: 0,
        totalPausedSeconds: 0,
        startedAt: '2026-12-20T12:00:00.000Z',
        pausedAt: null,
        endedAt: null,
        targetEndAt: null,
        anchorLabel: null,
        needsDurationConfirm: false,
      },
    },
  });

  // Completing NOW promotes todayQueue[0] and clears matching activeSession
  const afterDone = applyMoveTaskBucket(initial, 'task-now', TaskBucket.DONE);
  assert.equal(afterDone.board.nowTask?.id, 'task-today-1');
  assert.equal(afterDone.board.todayQueue.length, 0);
  assert.equal(afterDone.board.doneToday[0]?.id, 'task-now');
  assert.equal(afterDone.focusStats.activeSession, null);
  assert.equal(afterDone.board.focusCapCount, 1);

  // Deleting NOW promotes todayQueue[0] and clears matching activeSession
  const afterDelete = applyDeleteTask(initial, 'task-now');
  assert.equal(afterDelete.board.nowTask?.id, 'task-today-1');
  assert.equal(afterDelete.focusStats.activeSession, null);

  // Pulling LATER to TODAY with swapWithTaskId swaps into LATER and keeps focusCapCount balanced
  const afterSwap = applyMoveTaskBucket(
    initial,
    'task-later-1',
    TaskBucket.TODAY,
    'task-today-1',
  );
  assert.ok(afterSwap.board.todayQueue.some((t) => t.id === 'task-later-1'));
  assert.ok(afterSwap.board.later.some((t) => t.id === 'task-today-1'));
  assert.equal(afterSwap.board.focusCapCount, 2);

  // Promoting LATER to NOW demotes previous NOW to TODAY and clears previous activeSession
  const afterPromote = applyMoveTaskBucket(initial, 'task-later-1', TaskBucket.NOW);
  assert.equal(afterPromote.board.nowTask?.id, 'task-later-1');
  assert.ok(afterPromote.board.todayQueue.some((t) => t.id === 'task-now'));
  assert.equal(afterPromote.focusStats.activeSession, null);
});

test('Slice 6: remaining deterministic reducers (profile, micro-step, stale, save point, goals, recurring, notes, night brief)', () => {
  let snap = makeSnapshot({
    board: {
      staleYesterday: [makeTask({ id: 'task-today-1', bucket: TaskBucket.TODAY })],
      nowTask: makeTask({
        id: 'task-now',
        wrapUpSteps: [
          {
            id: 'ms-1',
            taskId: 'task-now',
            kind: 'WRAP_UP' as never,
            label: 'مراجعة',
            isDone: false,
            position: 0,
          },
        ],
      }),
    },
  });

  // Profile
  snap = applyProfilePatch(snap, { maxTodayCap: 4, sensoryTheme: SensoryTheme.SAGE });
  assert.equal(snap.board.focusCapMax, 4);
  assert.equal(snap.board.focusProfile.sensoryTheme, SensoryTheme.SAGE);

  // Close 10% micro-step toggle
  snap = applyToggleMicroStep(snap, 'task-now', 'ms-1', true);
  assert.equal(snap.board.nowTask?.wrapUpSteps[0]?.isDone, true);

  // Stale keep + sweep
  const kept = applyKeepYesterdayTask(snap, 'task-today-1');
  assert.equal(kept.board.staleYesterday.length, 0);
  const swept = applySweepStaleTasks(snap, StaleSweepAction.ARCHIVE_TO_MEMORY);
  assert.equal(swept.board.staleYesterday.length, 0);
  assert.ok(swept.board.memoryNotes.length > snap.board.memoryNotes.length);

  // Save point
  snap = applySavePoint(snap, {
    id: 'sp-1',
    taskId: 'task-now',
    taskTitle: 'مهمة تجريبية',
    recapText: 'وصلت للقسم الثاني',
    nextTwoMinStep: 'اكتب العنوان',
    createdAt: '2026-12-20T12:00:00.000Z',
  });
  assert.equal(snap.board.latestWorkspaceSavePoint?.id, 'sp-1');
  assert.equal(snap.board.nowTask?.latestSavePoint?.id, 'sp-1');

  // Focus session resume / extend / finish
  snap = applySetActiveSession(
    snap,
    makeOptimisticFocusSession(snap, 'sess-x', {
      mode: FocusSessionMode.TIMED,
      plannedSeconds: 600,
    }),
  );
  snap = applyPauseSession(snap, '2026-12-20T12:05:00.000Z');
  assert.equal(snap.focusStats.activeSession?.status, FocusSessionStatus.PAUSED);
  snap = applyResumeSession(snap, Date.parse('2026-12-20T12:06:00.000Z'));
  assert.equal(snap.focusStats.activeSession?.status, FocusSessionStatus.ACTIVE);
  snap = applyExtendSession(snap, { addSeconds: 900 });
  assert.equal(snap.focusStats.activeSession?.plannedSeconds, 1500);
  const finishedOptimistic = applyFinishSessionOptimistic(snap);
  assert.equal(finishedOptimistic.focusStats.activeSession, null);
  snap = reconcileFinishedSession(snap, {
    ...snap.focusStats.activeSession!,
    actualSeconds: 300,
    status: FocusSessionStatus.COMPLETED,
    endedAt: '2026-12-20T12:11:00.000Z',
  });
  assert.equal(snap.focusStats.todayMinutes, 15);

  // Goals + Recurring Steps
  const g2 = makeOptimisticGoal(snap, 'temp-goal-2', {
    title: 'هدف جديد',
    horizon: GoalHorizon.LONG,
  });
  snap = applyCreateGoal(snap, g2);
  snap = reconcileGoal(snap, { ...g2, id: 'goal-2' }, 'temp-goal-2');
  snap = applyCreateRecurringStep(snap, 'goal-2', {
    id: 'rec-1',
    goalId: 'goal-2',
    title: 'قراءة ١٠ صفحات',
    entryStep: 'افتح الكتاب',
    estimatedMinutes: 10,
    cadence: RecurrenceCadence.DAILY,
    isActive: true,
    completedToday: false,
    createdAt: '2026-12-20T12:00:00.000Z',
  });
  snap = applyUpdateRecurringStep(snap, 'goal-2', 'rec-1', { isActive: false });
  assert.equal(
    snap.board.goals.spotlight.find((g) => g.id === 'goal-2')?.recurringSteps[0]?.isActive,
    false,
  );
  snap = applyDeleteRecurringStep(snap, 'goal-2', 'rec-1');
  assert.equal(
    snap.board.goals.spotlight.find((g) => g.id === 'goal-2')?.recurringSteps.length,
    0,
  );
  snap = applyUpdateGoal(snap, 'goal-2', { status: GoalStatus.COMPLETED });
  assert.equal(snap.board.goals.spotlight.some((g) => g.id === 'goal-2'), false);
  snap = applyDeleteGoal(snap, 'goal-1');
  assert.equal(snap.board.goals.spotlight.length, 0);

  // Memory notes pin / promote / delete
  const n2 = makeOptimisticNote(snap, 'temp-n2', { title: 'مذكرة مثبتة' });
  snap = applyParkNote(snap, n2);
  snap = applyUpdateNote(snap, 'temp-n2', { isPinned: true });
  assert.equal(snap.board.memoryNotes[0]?.id, 'temp-n2');
  snap = reconcilePromotedCapture(
    snap,
    'temp-n2',
    makeTask({ id: 'task-promoted', title: 'مذكرة مثبتة', bucket: TaskBucket.LATER }),
  );
  assert.equal(snap.board.memoryNotes[0]?.promotedTaskId, 'task-promoted');
  snap = applyDeleteNote(snap, 'temp-n2');
  assert.equal(snap.board.memoryNotes.some((n) => n.id === 'temp-n2'), false);

  // Night brief upsert / clear
  const brief = makeOptimisticNightBrief(snap, 'temp-nb', {
    taskId: 'task-now',
    morningEnergy: MorningEnergy.SHARP,
  });
  snap = applyUpsertNightBrief(snap, brief);
  assert.equal(snap.board.pendingNightBrief?.morningEnergy, MorningEnergy.SHARP);
  snap = applyClearNightBrief(snap);
  assert.equal(snap.board.pendingNightBrief, null);
});

test('Slice 7: DELETE mutation without reconcile persists into confirmed and does not revert', async () => {
  const engine = new OptimisticWorkspaceEngine();
  engine.hydrate(makeSnapshot());

  const op = engine.runOptimistic({
    apply: (snap) => applyDeleteNote(snap, 'note-1'),
    request: async () => ({ deleted: true as const }),
    errorMessage: 'تعذر حذف المذكرة',
  });

  assert.equal(engine.getSnapshot().board?.memoryNotes.length, 0);
  await op;

  assert.equal(engine.getSnapshot().pendingCount, 0);
  assert.equal(engine.getSnapshot().board?.memoryNotes.length, 0);
  assert.equal(engine.getConfirmed()?.board.memoryNotes.length, 0);
});

test('Regression: serialized session actions execute strictly in order after start', async () => {
  const engine = new OptimisticWorkspaceEngine();
  engine.hydrate(makeSnapshot());

  const tempId = createTempId('session');
  const startReq = deferred<NonNullable<FocusStatsDto['activeSession']>>();
  const pauseReq = deferred<NonNullable<FocusStatsDto['activeSession']>>();
  const resumeReq = deferred<NonNullable<FocusStatsDto['activeSession']>>();
  const callOrder: string[] = [];

  const realSession = {
    id: 'uuid-seq-1',
    taskId: 'task-now',
    taskTitle: 'مهمة تجريبية',
    goalId: null,
    goalTitle: null,
    mode: FocusSessionMode.TIMED,
    status: FocusSessionStatus.ACTIVE,
    plannedSeconds: 1500,
    actualSeconds: 0,
    totalPausedSeconds: 0,
    startedAt: '2026-12-20T12:00:00.000Z',
    pausedAt: null,
    endedAt: null,
    targetEndAt: null,
    anchorLabel: null,
    needsDurationConfirm: false,
  };

  const startOp = engine.startSessionOptimistic({
    tempSessionId: tempId,
    apply: (snap) =>
      applySetActiveSession(
        snap,
        makeOptimisticFocusSession(snap, tempId, {
          mode: FocusSessionMode.TIMED,
          plannedSeconds: 1500,
        }),
      ),
    request: () => {
      callOrder.push('start');
      return startReq.promise;
    },
    reconcile: (snap, s) => applySetActiveSession(snap, s),
    errorMessage: 'start failed',
  });

  const pauseOp = engine.runSessionMutation({
    sessionId: tempId,
    apply: (snap) => applyPauseSession(snap),
    request: (id) => {
      callOrder.push(`pause:${id}`);
      return pauseReq.promise;
    },
    reconcile: (snap, s) => applySetActiveSession(snap, s),
    errorMessage: 'pause failed',
  });

  const resumeOp = engine.runSessionMutation({
    sessionId: tempId,
    apply: (snap) => applyResumeSession(snap),
    request: (id) => {
      callOrder.push(`resume:${id}`);
      return resumeReq.promise;
    },
    reconcile: (snap, s) => applySetActiveSession(snap, s),
    errorMessage: 'resume failed',
  });

  assert.deepEqual(callOrder, ['start']);
  startReq.resolve(realSession);
  await startOp;
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(callOrder, ['start', 'pause:uuid-seq-1']);

  pauseReq.resolve({
    ...realSession,
    status: FocusSessionStatus.PAUSED,
    pausedAt: '2026-12-20T12:01:00.000Z',
  });
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(callOrder, ['start', 'pause:uuid-seq-1', 'resume:uuid-seq-1']);

  resumeReq.resolve(realSession);
  await Promise.all([pauseOp, resumeOp]);
  assert.equal(engine.getSnapshot().focusStats?.activeSession?.status, FocusSessionStatus.ACTIVE);
});

test('Regression: reconcileTask preserves queue order within the same bucket and applyConfirmedUpdate bumps syncEpoch', () => {
  const base = makeSnapshot({
    board: {
      todayQueue: [
        makeTask({ id: 't-first', title: 'أولاً', bucket: TaskBucket.TODAY, sortOrder: 0 }),
        makeTask({ id: 't-second', title: 'ثانياً', bucket: TaskBucket.TODAY, sortOrder: 1 }),
      ],
    },
  });

  const reconciled = reconcileTask(
    base,
    makeTask({ id: 't-first', title: 'أولاً معدلة', bucket: TaskBucket.TODAY, sortOrder: 0 }),
  );
  assert.deepEqual(
    reconciled.board.todayQueue.map((t) => t.id),
    ['t-first', 't-second'],
  );
  assert.equal(reconciled.board.todayQueue[0]?.title, 'أولاً معدلة');

  const engine = new OptimisticWorkspaceEngine();
  engine.hydrate(base);
  const olderEpoch = engine.beginSync();
  engine.applyConfirmedUpdate((snap) =>
    applyTaskFieldsUpdate(snap, 't-first', { title: 'تحديث AI' }),
  );
  assert.equal(engine.commitSync(base, olderEpoch), false);
  assert.equal(engine.getSnapshot().board?.todayQueue[0]?.title, 'تحديث AI');
});

test('Security: engine.clear() cancels queued session mutations behind an in-flight start', async () => {
  const engine = new OptimisticWorkspaceEngine();
  engine.hydrate(makeSnapshot());

  const tempId = createTempId('session');
  const startReq = deferred<NonNullable<FocusStatsDto['activeSession']>>();
  let pauseRequestCalled = false;

  const startOp = engine.startSessionOptimistic({
    tempSessionId: tempId,
    apply: (snap) =>
      applySetActiveSession(
        snap,
        makeOptimisticFocusSession(snap, tempId, {
          mode: FocusSessionMode.TIMED,
          plannedSeconds: 1500,
        }),
      ),
    request: () => startReq.promise,
    reconcile: (snap, s) => applySetActiveSession(snap, s),
    errorMessage: 'start failed',
  });

  const pauseOp = engine.runSessionMutation({
    sessionId: tempId,
    apply: (snap) => applyPauseSession(snap),
    request: () => {
      pauseRequestCalled = true;
      return Promise.reject(new Error('must not fire after logout'));
    },
    reconcile: (snap, s) => applySetActiveSession(snap, s),
    errorMessage: 'pause failed',
  });

  // Simulate logout / 401 before start resolves
  engine.clear();
  startReq.resolve({
    id: 'uuid-after-logout',
    taskId: 'task-now',
    taskTitle: 'مهمة تجريبية',
    goalId: null,
    goalTitle: null,
    mode: FocusSessionMode.TIMED,
    status: FocusSessionStatus.ACTIVE,
    plannedSeconds: 1500,
    actualSeconds: 0,
    totalPausedSeconds: 0,
    startedAt: '2026-12-20T12:00:00.000Z',
    pausedAt: null,
    endedAt: null,
    targetEndAt: null,
    anchorLabel: null,
    needsDurationConfirm: false,
  });

  await Promise.all([startOp, pauseOp]);
  assert.equal(pauseRequestCalled, false);
});

test('Prayer Anchor & negative live adjustment clamp remaining time to 60s and detach anchor', () => {
  const startMs = Date.parse('2026-12-20T12:00:00.000Z');
  const nowMs = Date.parse('2026-12-20T12:10:00.000Z');
  const base = makeSnapshot({
    focusStats: {
      activeSession: {
        id: 'sess-anchor',
        taskId: 'task-now',
        taskTitle: 'مهمة تجريبية',
        goalId: null,
        goalTitle: null,
        mode: FocusSessionMode.TIMED,
        status: FocusSessionStatus.ACTIVE,
        plannedSeconds: 1800,
        actualSeconds: 0,
        totalPausedSeconds: 0,
        startedAt: new Date(startMs).toISOString(),
        pausedAt: null,
        endedAt: null,
        targetEndAt: '2026-12-20T12:30:00.000Z',
        anchorLabel: 'صلاة العصر',
        needsDurationConfirm: false,
      },
    },
  });

  const adjusted = applyExtendSession(base, { addSeconds: -3600 }, nowMs);
  assert.equal(adjusted.focusStats.activeSession?.targetEndAt, null);
  assert.equal(adjusted.focusStats.activeSession?.anchorLabel, null);
  assert.equal(adjusted.focusStats.activeSession?.plannedSeconds, 660); // 600s elapsed + 60s floor
});
