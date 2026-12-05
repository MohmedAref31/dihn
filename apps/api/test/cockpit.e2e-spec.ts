import {
  CockpitBoardDto,
  DEFAULT_WORKSPACE_ID,
  FocusSessionMode,
  FocusSessionStatus,
  FocusStatsDto,
  GoalHorizon,
  GoalStatus,
  MorningEnergy,
  RecurrenceCadence,
  TaskBucket,
} from '@adhd-sec-brain/shared';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { getLogicalDateKey } from '../src/common/utils/logical-day.util';
import { AI_PROVIDERS } from '../src/modules/ai/ai-provider.port';

describe('Dihn Cockpit API (e2e against PostgreSQL)', () => {
  jest.setTimeout(15000);
  let app: INestApplication;
  let dataSource: DataSource;
  let authToken: string;
  let authWorkspaceId: string;

  const authed = () => {
    const server = app.getHttpServer();
    return {
      get: (url: string) =>
        request(server).get(url).set('Authorization', `Bearer ${authToken}`),
      post: (url: string) =>
        request(server).post(url).set('Authorization', `Bearer ${authToken}`),
      patch: (url: string) =>
        request(server).patch(url).set('Authorization', `Bearer ${authToken}`),
      put: (url: string) =>
        request(server).put(url).set('Authorization', `Bearer ${authToken}`),
      delete: (url: string) =>
        request(server).delete(url).set('Authorization', `Bearer ${authToken}`),
    };
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AI_PROVIDERS)
      .useValue([])
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();

    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await dataSource.query(
      `TRUNCATE TABLE "night_briefs", "workspace_ai_keys", "users", "focus_sessions", "save_points", "task_micro_steps", "parked_captures", "tasks", "brain_dumps", "goal_recurring_steps", "goals" CASCADE`,
    );
    await dataSource.query(`DELETE FROM "workspaces" WHERE id <> $1`, [
      DEFAULT_WORKSPACE_ID,
    ]);

    const regRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        name: 'مستخدم الاختبار',
        email: 'primary@dihn.test',
        password: 'Password123!',
      })
      .expect(201);
    authToken = regRes.body.accessToken as string;
    authWorkspaceId = regRes.body.user.workspaceId as string;
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health reports healthy database', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('up');
  });

  it('triages Brain Dump into Focus Cap (max 3), Goals, and lightweight Parking Lot', async () => {
    const dumpRes = await authed()
      .post('/brain-dumps')
      .send({
        rawText:
          'لازم أراجع الـ PR اليوم، ولازم أبعت الفاتورة اليوم، ولازم أرد على أحمد اليوم، ولازم أشتري شاحن اليوم، وفكرة أضيف وضع الصوت، وهدفي أقرأ كتاب العادات الذرية',
      })
      .expect(201);

    expect(dumpRes.body.overflowedToLaterCount).toBeGreaterThanOrEqual(1);
    expect(dumpRes.body.createdParkedCaptures).toHaveLength(1);
    expect(dumpRes.body.createdGoals).toHaveLength(1);

    const boardRes = await authed()
      .get('/tasks/board')
      .set('x-timezone', 'Africa/Cairo')
      .expect(200);

    const board = boardRes.body as CockpitBoardDto;
    expect(board.nowTask).not.toBeNull();
    expect(board.focusCapCount).toBe(3);
    expect(board.todayQueue.length).toBe(2);
    expect(board.later.length).toBeGreaterThanOrEqual(1);
    expect(board.parkingLot).toHaveLength(1);
    expect(board.goals.spotlight).toHaveLength(1);
  });

  it('supports Stuck, cached Close 10%, completion auto-promote, and Goal step increment', async () => {
    const goalRes = await authed()
      .post('/goals')
      .send({ title: 'إتقان الإنجليزية', horizon: GoalHorizon.LONG })
      .expect(201);

    const dumpRes = await authed()
      .post('/brain-dumps')
      .send({
        rawText: 'لازم أخلص درس الإنجليزية اليوم، ولازم أراجع الإيميلات اليوم',
      })
      .expect(201);

    const nowId = dumpRes.body.createdTasks[0].id as string;

    await authed()
      .patch(`/tasks/${nowId}`)
      .send({ goalId: goalRes.body.id })
      .expect(200);

    const stuckRes = await authed()
      .post(`/tasks/${nowId}/stuck`)
      .expect(201);
    expect(stuckRes.body.entryStep.length).toBeGreaterThan(5);

    const closeFirst = await authed()
      .post(`/tasks/${nowId}/close-10`)
      .expect(201);
    expect(closeFirst.body.wrapUpSteps).toHaveLength(3);

    const closeSecond = await authed()
      .post(`/tasks/${nowId}/close-10`)
      .expect(201);
    expect(closeSecond.body.wrapUpSteps.map((s: { id: string }) => s.id)).toEqual(
      closeFirst.body.wrapUpSteps.map((s: { id: string }) => s.id),
    );

    const stepId = closeFirst.body.wrapUpSteps[0].id as string;
    const toggled = await authed()
      .patch(`/tasks/${nowId}/micro-steps/${stepId}`)
      .send({ isDone: true })
      .expect(200);
    expect(toggled.body.isDone).toBe(true);

    await authed()
      .patch(`/tasks/${nowId}`)
      .send({ bucket: TaskBucket.DONE })
      .expect(200);

    const boardRes = await authed().get('/tasks/board').expect(200);
    const board = boardRes.body as CockpitBoardDto;
    expect(board.nowTask?.id).not.toBe(nowId);
    expect(board.nowTask?.title).toContain('الإيميلات');
    expect(board.goals.spotlight[0].completedStepsCount).toBe(1);

    // Undo completion restores completedAt = null and decrements Goal progress
    const undone = await authed()
      .patch(`/tasks/${nowId}`)
      .send({ bucket: TaskBucket.NOW })
      .expect(200);
    expect(undone.body.completedAt).toBeNull();
    expect(undone.body.goalTitle).toBe('إتقان الإنجليزية');

    // Demote NOW -> TODAY works cleanly without forcing back to NOW
    const demoted = await authed()
      .patch(`/tasks/${nowId}`)
      .send({ bucket: TaskBucket.TODAY })
      .expect(200);
    expect(demoted.body.bucket).toBe(TaskBucket.TODAY);

    const boardAfterUndo = (await authed().get('/tasks/board').expect(200))
      .body as CockpitBoardDto;
    expect(boardAfterUndo.goals.spotlight[0].completedStepsCount).toBe(0);
  });

  it('enforces Spotlight Goal cap (3), generates Next Step into Later, and tracks 48h Checkpoints', async () => {
    for (let i = 1; i <= 4; i++) {
      const targetAt =
        i === 1 || i === 3
          ? new Date(Date.now() + 20 * 60 * 60 * 1000).toISOString()
          : i === 2
            ? new Date(Date.now() + 70 * 60 * 60 * 1000).toISOString()
            : null;
      await authed()
        .post('/goals')
        .send({
          title: `هدف ${i}`,
          horizon: i <= 2 ? GoalHorizon.SHORT : GoalHorizon.LONG,
          targetAt,
        })
        .expect(201);
    }

    const board1 = (await authed().get('/tasks/board').expect(200))
      .body as CockpitBoardDto;
    expect(board1.goals.spotlight).toHaveLength(3);
    expect(board1.goals.paused).toHaveLength(1);
    expect(board1.upcomingCheckpoints).toHaveLength(1);

    const pausedGoalId = board1.goals.paused[0].id;
    const spotlightGoalId = board1.goals.spotlight[0].id;

    await authed()
      .patch(`/goals/${pausedGoalId}`)
      .send({ status: GoalStatus.SPOTLIGHT, swapWithGoalId: spotlightGoalId })
      .expect(200);

    const nextStepRes = await authed()
      .post(`/goals/${pausedGoalId}/next-step`)
      .expect(201);
    expect(nextStepRes.body.bucket).toBe(TaskBucket.LATER);
    expect(nextStepRes.body.goalId).toBe(pausedGoalId);
  });

  it('handles Drifted capture, Parking Lot promote, and per-Task Save Points', async () => {
    const dumpRes = await authed()
      .post('/brain-dumps')
      .send({ rawText: 'لازم أكتب التقرير اليوم' })
      .expect(201);
    const taskId = dumpRes.body.createdTasks[0].id as string;

    const drifted = await authed()
      .post('/focus/drifted')
      .send({ distractionText: 'أشتري سماعة جديدة' })
      .expect(201);
    expect(drifted.body.parkedCapture.title).toBe('أشتري سماعة جديدة');
    expect(drifted.body.refocusMessage.length).toBeGreaterThan(5);

    const promoted = await authed()
      .post(`/parking-lot/${drifted.body.parkedCapture.id}/promote`)
      .expect(201);
    expect(promoted.body.title).toBe('أشتري سماعة جديدة');

    await authed()
      .post('/focus/save-point')
      .send({
        taskId,
        recapText: 'خلصت المقدمة فقط',
        nextTwoMinStep: 'أكتب ٣ نقاط للخاتمة',
      })
      .expect(201);

    const board = (await authed().get('/tasks/board').expect(200))
      .body as CockpitBoardDto;
    expect(board.latestWorkspaceSavePoint?.recapText).toBe('خلصت المقدمة فقط');
    expect(board.nowTask?.latestSavePoint?.nextTwoMinStep).toBe('أكتب ٣ نقاط للخاتمة');

    // Verify stale detection respects workspace existence
    const ws = await dataSource.query(`SELECT id FROM workspaces WHERE id = $1`, [
      authWorkspaceId,
    ]);
    expect(ws).toHaveLength(1);
  });

  it('tracks Focus Sessions across start, extend, pause/resume, finish, and Logical Day stats', async () => {
    const goalRes = await authed()
      .post('/goals')
      .send({ title: 'إتقان الإنجليزية', horizon: GoalHorizon.LONG })
      .expect(201);

    const dumpRes = await authed()
      .post('/brain-dumps')
      .send({ rawText: 'لازم أراجع كلمات اليوم' })
      .expect(201);
    const taskId = dumpRes.body.createdTasks[0].id as string;

    await authed()
      .patch(`/tasks/${taskId}`)
      .send({ goalId: goalRes.body.id })
      .expect(200);

    const started = await authed()
      .post('/focus/sessions/start')
      .send({ mode: FocusSessionMode.SPARK, plannedSeconds: 120 })
      .expect(201);
    expect(started.body.taskId).toBe(taskId);
    expect(started.body.goalId).toBe(goalRes.body.id);
    expect(started.body.status).toBe(FocusSessionStatus.ACTIVE);

    const extended = await authed()
      .post(`/focus/sessions/${started.body.id}/extend`)
      .send({ addSeconds: 900 })
      .expect(201);
    expect(extended.body.mode).toBe(FocusSessionMode.TIMED);
    expect(extended.body.plannedSeconds).toBe(1020);

    const paused = await authed()
      .post(`/focus/sessions/${started.body.id}/pause`)
      .expect(201);
    expect(paused.body.status).toBe(FocusSessionStatus.PAUSED);

    const resumed = await authed()
      .post(`/focus/sessions/${started.body.id}/resume`)
      .expect(201);
    expect(resumed.body.status).toBe(FocusSessionStatus.ACTIVE);

    const finished = await authed()
      .post(`/focus/sessions/${started.body.id}/finish`)
      .send({ status: FocusSessionStatus.COMPLETED, overrideMinutes: 15 })
      .expect(201);
    expect(finished.body.actualSeconds).toBe(900);

    const statsRes = await authed()
      .get('/focus/stats')
      .set('x-timezone', 'Africa/Cairo')
      .expect(200);
    const stats = statsRes.body as FocusStatsDto;
    expect(stats.activeSession).toBeNull();
    expect(stats.todayMinutes).toBe(15);
    expect(stats.todaySessionsCount).toBe(1);
    expect(stats.activeDaysLast7).toBe(1);
    expect(stats.last7Days).toHaveLength(7);
    expect(stats.byGoal[0].goalTitle).toBe('إتقان الإنجليزية');
  });

  it('materializes daily recurring Goal steps without duplicates, retires stale days, and tracks completedToday', async () => {
    const goalRes = await authed()
      .post('/goals')
      .send({ title: 'اللياقة اليومية', horizon: GoalHorizon.LONG })
      .expect(201);

    const stepRes = await authed()
      .post(`/goals/${goalRes.body.id}/recurring-steps`)
      .send({
        title: 'مشي 15 دقيقة',
        entryStep: 'ارتدِ الحذاء الرياضي وابدأ عند الباب',
        estimatedMinutes: 15,
        cadence: RecurrenceCadence.DAILY,
      })
      .expect(201);

    const firstBoard = await authed().get('/tasks/board').expect(200);
    const firstBody = firstBoard.body as CockpitBoardDto;
    const allFirstTasks = [
      ...(firstBody.nowTask ? [firstBody.nowTask] : []),
      ...firstBody.todayQueue,
      ...firstBody.later,
    ];
    const spawned = allFirstTasks.filter((t) => t.recurringStepId === stepRes.body.id);
    expect(spawned).toHaveLength(1);
    expect(spawned[0].isRecurring).toBe(true);

    // Repeated GET /tasks/board must not duplicate today's task
    const secondBoard = await authed().get('/tasks/board').expect(200);
    const secondBody = secondBoard.body as CockpitBoardDto;
    const allSecondTasks = [
      ...(secondBody.nowTask ? [secondBody.nowTask] : []),
      ...secondBody.todayQueue,
      ...secondBody.later,
    ];
    expect(allSecondTasks.filter((t) => t.recurringStepId === stepRes.body.id)).toHaveLength(1);

    // Age the spawned task + step to a previous Logical Day (in LATER so 3 brain-dump tasks fill Focus Cap = 3)
    await dataSource.query(
      `UPDATE tasks SET recurring_logical_date = '2020-01-01', bucket = 'LATER' WHERE id = $1`,
      [spawned[0].id],
    );
    await dataSource.query(
      `UPDATE goal_recurring_steps SET last_spawned_logical_date = '2020-01-01' WHERE id = $1`,
      [stepRes.body.id],
    );
    await authed()
      .post('/brain-dumps')
      .send({
        rawText: 'لازم أراجع التقرير اليوم، ولازم أبعت الرد اليوم، ولازم أنسق الموعد اليوم',
      })
      .expect(201);

    const rolloverBoard = await authed().get('/tasks/board').expect(200);
    const rolloverBody = rolloverBoard.body as CockpitBoardDto;

    // Prior recurring task retired silently to LET_GO (and not shown in staleYesterday)
    const [retiredRow] = await dataSource.query(`SELECT bucket FROM tasks WHERE id = $1`, [
      spawned[0].id,
    ]);
    expect(retiredRow.bucket).toBe(TaskBucket.LET_GO);
    expect(rolloverBody.staleYesterday.some((t) => t.id === spawned[0].id)).toBe(false);

    // Fresh task spawned cleanly into LATER because Focus Cap = 3 is full
    const freshInLater = rolloverBody.later.filter((t) => t.recurringStepId === stepRes.body.id);
    expect(freshInLater).toHaveLength(1);

    // Complete today's recurring task -> completedToday becomes true and no respawn occurs
    await authed()
      .patch(`/tasks/${freshInLater[0].id}`)
      .send({ bucket: TaskBucket.DONE })
      .expect(200);

    const doneBoard = await authed().get('/tasks/board').expect(200);
    const doneBody = doneBoard.body as CockpitBoardDto;
    expect(doneBody.goals.spotlight[0].completedStepsCount).toBe(1);
    expect(doneBody.goals.spotlight[0].recurringSteps[0].completedToday).toBe(true);
    const activeRespawns = [
      ...(doneBody.nowTask ? [doneBody.nowTask] : []),
      ...doneBody.todayQueue,
      ...doneBody.later,
    ].filter((t) => t.recurringStepId === stepRes.body.id);
    expect(activeRespawns).toHaveLength(0);
  });

  it('supports updating and deleting tasks and goals safely', async () => {
    const goalRes = await authed()
      .post('/goals')
      .send({ title: 'إطلاق النسخة الأولى', horizon: GoalHorizon.LONG })
      .expect(201);
    const goalId = goalRes.body.id as string;

    const dumpRes = await authed()
      .post('/brain-dumps')
      .send({
        rawText: 'لازم أجهز العرض التقديمي اليوم، ولازم أراجع البريد اليوم',
      })
      .expect(201);

    const initialBoardRes = await authed().get('/tasks/board').expect(200);
    const initialBoard = initialBoardRes.body as CockpitBoardDto;
    const nowId = initialBoard.nowTask!.id;
    const todayId = initialBoard.todayQueue[0].id;

    // Link TODAY task to Goal
    await authed()
      .patch(`/tasks/${todayId}`)
      .send({ goalId })
      .expect(200);

    // 1. Update NOW task title, entryStep, and estimatedMinutes
    const updatedTaskRes = await authed()
      .patch(`/tasks/${nowId}`)
      .send({
        title: 'تجهيز الشرائح الأساسية',
        entryStep: 'افتح ملف العرض واكتب العنوان فقط',
        estimatedMinutes: 25,
      })
      .expect(200);
    expect(updatedTaskRes.body.title).toBe('تجهيز الشرائح الأساسية');
    expect(updatedTaskRes.body.entryStep).toBe('افتح ملف العرض واكتب العنوان فقط');
    expect(updatedTaskRes.body.estimatedMinutes).toBe(25);

    // 2. Start focus session on NOW task, then DELETE NOW task -> session closes & TODAY auto-promotes
    await authed()
      .post('/focus/sessions/start')
      .send({ taskId: nowId, mode: FocusSessionMode.TIMED, plannedSeconds: 900 })
      .expect(201);

    const deleteTaskRes = await authed()
      .delete(`/tasks/${nowId}`)
      .expect(200);
    expect(deleteTaskRes.body).toEqual({ deleted: true });

    const statsAfterDelete = await authed().get('/focus/stats').expect(200);
    expect((statsAfterDelete.body as FocusStatsDto).activeSession).toBeNull();

    const boardAfterTaskDeleteRes = await authed()
      .get('/tasks/board')
      .expect(200);
    const boardAfterTaskDelete = boardAfterTaskDeleteRes.body as CockpitBoardDto;
    expect(boardAfterTaskDelete.nowTask?.id).toBe(todayId);
    expect(boardAfterTaskDelete.todayQueue).toHaveLength(0);
    expect(dumpRes.body.createdTasks.length).toBeGreaterThanOrEqual(2);

    // 3. Update Goal title and horizon
    const updatedGoalRes = await authed()
      .patch(`/goals/${goalId}`)
      .send({ title: 'إطلاق النسخة التجريبية', horizon: GoalHorizon.SHORT })
      .expect(200);
    expect(updatedGoalRes.body.title).toBe('إطلاق النسخة التجريبية');
    expect(updatedGoalRes.body.horizon).toBe(GoalHorizon.SHORT);

    // 4. Delete Goal -> removed from board while linked task stays intact with goalId === null
    const deleteGoalRes = await authed()
      .delete(`/goals/${goalId}`)
      .expect(200);
    expect(deleteGoalRes.body).toEqual({ deleted: true });

    const finalBoardRes = await authed().get('/tasks/board').expect(200);
    const finalBoard = finalBoardRes.body as CockpitBoardDto;
    expect(finalBoard.goals.spotlight).toHaveLength(0);
    expect(finalBoard.goals.paused).toHaveLength(0);
    expect(finalBoard.nowTask?.id).toBe(todayId);
    expect(finalBoard.nowTask?.goalId).toBeNull();
  });

  it('protects routes with JWT, isolates Workspaces per User, and encrypts BYOK AI keys', async () => {
    const server = app.getHttpServer();

    // 1. Unauthenticated requests are rejected with 401
    await request(server).get('/tasks/board').expect(401);
    await request(server).get('/auth/me').expect(401);

    // 2. /auth/me returns primary user profile
    const meRes = await authed().get('/auth/me').expect(200);
    expect(meRes.body.email).toBe('primary@dihn.test');
    expect(meRes.body.workspaceId).toBe(authWorkspaceId);

    // 3. Login returns fresh token for existing user and rejects bad password
    await request(server)
      .post('/auth/login')
      .send({ email: 'primary@dihn.test', password: 'WrongPassword!' })
      .expect(401);

    const loginRes = await request(server)
      .post('/auth/login')
      .send({ email: 'primary@dihn.test', password: 'Password123!' })
      .expect(201);
    expect(typeof loginRes.body.accessToken).toBe('string');

    // 4. Create goal under user 1; register user 2 and confirm workspace isolation
    await authed()
      .post('/goals')
      .send({ title: 'هدف المستخدم الأول', horizon: GoalHorizon.LONG })
      .expect(201);

    const user2Res = await request(server)
      .post('/auth/register')
      .send({
        name: 'المستخدم الثاني',
        email: 'second@dihn.test',
        password: 'Password456!',
      })
      .expect(201);
    const user2Token = user2Res.body.accessToken as string;
    expect(user2Res.body.user.workspaceId).not.toBe(authWorkspaceId);

    const user2Board = (
      await request(server)
        .get('/tasks/board')
        .set('Authorization', `Bearer ${user2Token}`)
        .expect(200)
    ).body as CockpitBoardDto;
    expect(user2Board.goals.spotlight).toHaveLength(0);

    // 5. Save per-user AI key -> stored encrypted in DB, masked in API response, deletable
    const rawKey = 'AIzaSyFakeUserSecret9f2a';
    const putKeyRes = await authed()
      .put('/settings/ai-keys/gemini')
      .send({ apiKey: rawKey })
      .expect(200);
    expect(putKeyRes.body.configured).toBe(true);
    expect(putKeyRes.body.keyHint).toBe('••••9f2a');

    const [dbRow] = await dataSource.query(
      `SELECT encrypted_key, key_hint FROM workspace_ai_keys WHERE workspace_id = $1 AND provider = 'gemini'`,
      [authWorkspaceId],
    );
    expect(dbRow.encrypted_key).toMatch(/^v1:/);
    expect(dbRow.encrypted_key).not.toContain(rawKey);

    const listRes = await authed().get('/settings/ai-keys').expect(200);
    expect(listRes.body).toHaveLength(3);
    expect(JSON.stringify(listRes.body)).not.toContain(rawKey);

    await authed().delete('/settings/ai-keys/gemini').expect(200);
    const afterDeleteRes = await authed().get('/settings/ai-keys').expect(200);
    const geminiEntry = afterDeleteRes.body.find(
      (k: { provider: string }) => k.provider === 'gemini',
    );
    expect(geminiEntry.configured).toBe(false);
    expect(geminiEntry.keyHint).toBeNull();
  });

  it('stores ParkedCapture URLs and auto-applies Night Brief on the new Logical Day without violating Focus Cap = 3', async () => {
    // 1. ParkedCapture stores optional URL and surfaces it on /tasks/board
    const captureRes = await authed()
      .post('/parking-lot')
      .send({
        title: 'مرجع توثيق TypeScript',
        url: 'https://www.typescriptlang.org/docs/',
      })
      .expect(201);
    expect(captureRes.body.url).toBe('https://www.typescriptlang.org/docs/');

    await authed()
      .post('/parking-lot')
      .send({
        title: 'خطير',
        url: 'javascript:alert(1)',
      })
      .expect(400);

    // 2. Fill Focus Cap = 3 (1 NOW + 2 TODAY)
    await authed()
      .post('/brain-dumps')
      .send({
        rawText: 'لازم أكتب التقرير اليوم، ولازم أراجع الكود اليوم، ولازم أرسل البريد اليوم',
      })
      .expect(201);

    const beforeBoard = (await authed().get('/tasks/board').expect(200))
      .body as CockpitBoardDto;
    expect(beforeBoard.focusCapCount).toBe(3);
    expect(beforeBoard.parkingLot[0].url).toBe('https://www.typescriptlang.org/docs/');

    // 3. Stage Night Brief for tomorrow -> appears in pendingNightBrief without disturbing NOW
    const stageRes = await authed()
      .put('/night-brief')
      .send({
        firstMoveTitle: 'ابدأ مراجعة خطة الإطلاق بهدوء',
        morningEnergy: MorningEnergy.HEAVY,
      })
      .expect(200);
    expect(stageRes.body.appliedAt).toBeNull();
    expect(stageRes.body.morningEnergy).toBe(MorningEnergy.HEAVY);

    const stagedBoard = (await authed().get('/tasks/board').expect(200))
      .body as CockpitBoardDto;
    expect(stagedBoard.pendingNightBrief?.firstMoveTitle).toBe(
      'ابدأ مراجعة خطة الإطلاق بهدوء',
    );
    expect(stagedBoard.activeNightBrief).toBeNull();
    expect(stagedBoard.nowTask?.id).toBe(beforeBoard.nowTask?.id);

    // 4. Advance staged brief to today's Logical Day -> promotes to NOW & overflows extra TODAY task to LATER
    const todayKey = getLogicalDateKey(new Date(), 'Africa/Cairo');
    await dataSource.query(
      `UPDATE night_briefs SET target_logical_date = $1 WHERE id = $2`,
      [todayKey, stageRes.body.id],
    );

    const morningBoard = (await authed().get('/tasks/board').expect(200))
      .body as CockpitBoardDto;
    expect(morningBoard.nowTask?.title).toBe('ابدأ مراجعة خطة الإطلاق بهدوء');
    expect(morningBoard.focusCapCount).toBe(3);
    expect(morningBoard.todayQueue).toHaveLength(2);
    expect(morningBoard.later.length).toBeGreaterThanOrEqual(1);
    expect(morningBoard.activeNightBrief?.morningEnergy).toBe(MorningEnergy.HEAVY);
    expect(morningBoard.activeNightBrief?.appliedAt).toBeTruthy();
    expect(morningBoard.pendingNightBrief).toBeNull();
  });
});
