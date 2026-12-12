import {
  CHECKPOINT_WINDOW_HOURS,
  CheckpointItemDto,
  CoachingTone,
  CockpitBoardDto,
  EnergyState,
  FOCUS_CAP_TOTAL,
  FocusSessionStatus,
  GoalHorizon,
  GoalStatus,
  LOGICAL_DAY_START_HOUR,
  MemoryNoteKind,
  MicroStepDto,
  MicroStepKind,
  MorningEnergy,
  SPOTLIGHT_GOALS_CAP,
  StaleSweepAction,
  TaskBucket,
  TaskDto,
  TaskEnergyCost,
  UnblockSchema,
  WorkweekPreset,
  WrapUpSchema,
} from '@adhd-sec-brain/shared';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, MoreThanOrEqual, Not, Repository } from 'typeorm';
import {
  toBrainDumpHistoryItemDto,
  toFocusProfileDto,
  toGoalDto,
  toMemoryNoteDto,
  toMicroStepDto,
  toNightBriefDto,
  toRecurringStepDto,
  toSavePointDto,
  toTaskDto,
} from '../../common/mappers/domain-mappers';
import { resolveNextFocusBucket } from '../../common/utils/focus-cap.util';
import {
  computeCheckpointAt,
  getLogicalDateKey,
  getLogicalDayStart,
  getNextLogicalDateKey,
  isFromPreviousLogicalDay,
} from '../../common/utils/logical-day.util';
import {
  BrainDumpEntity,
  FocusSessionEntity,
  GoalEntity,
  GoalRecurringStepEntity,
  NightBriefEntity,
  ParkedCaptureEntity,
  SavePointEntity,
  TaskEntity,
  TaskMicroStepEntity,
  WorkspaceEntity,
} from '../../database/entities/index';
import { AiPrompts } from '../ai/ai-prompts';
import { AiRouterService } from '../ai/ai-router.service';
import { closeActiveSessionsForTask } from '../focus/focus-session.helper';
import { spawnTaskForRecurringStep } from '../goals/recurring-materializer.helper';
import {
  CreateTaskDto,
  SweepStaleTasksDto,
  ToggleMicroStepDto,
  UpdateTaskDto,
} from './tasks.dto';

function mapMorningToEnergyState(morning: MorningEnergy): EnergyState {
  switch (morning) {
    case MorningEnergy.HEAVY:
      return EnergyState.HEAVY;
    case MorningEnergy.SHARP:
      return EnergyState.FLOW;
    case MorningEnergy.OK:
    default:
      return EnergyState.STEADY;
  }
}

const ENERGY_COST_RANK: Record<TaskEnergyCost, number> = {
  [TaskEnergyCost.LOW]: 0,
  [TaskEnergyCost.MEDIUM]: 1,
  [TaskEnergyCost.HIGH]: 2,
};

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(WorkspaceEntity)
    private readonly workspaceRepo: Repository<WorkspaceEntity>,
    @InjectRepository(TaskEntity)
    private readonly taskRepo: Repository<TaskEntity>,
    @InjectRepository(TaskMicroStepEntity)
    private readonly stepRepo: Repository<TaskMicroStepEntity>,
    @InjectRepository(GoalEntity)
    private readonly goalRepo: Repository<GoalEntity>,
    @InjectRepository(GoalRecurringStepEntity)
    private readonly recurringRepo: Repository<GoalRecurringStepEntity>,
    @InjectRepository(ParkedCaptureEntity)
    private readonly parkedRepo: Repository<ParkedCaptureEntity>,
    @InjectRepository(SavePointEntity)
    private readonly savePointRepo: Repository<SavePointEntity>,
    @InjectRepository(NightBriefEntity)
    private readonly nightBriefRepo: Repository<NightBriefEntity>,
    @InjectRepository(BrainDumpEntity)
    private readonly brainDumpRepo: Repository<BrainDumpEntity>,
    @InjectRepository(FocusSessionEntity)
    private readonly focusSessionRepo: Repository<FocusSessionEntity>,
    private readonly aiRouter: AiRouterService,
    private readonly dataSource: DataSource,
  ) {}

  async getBoard(workspaceId: string, timezone: string): Promise<CockpitBoardDto> {
    const workspace = await this.workspaceRepo.findOne({ where: { id: workspaceId } });
    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const startHour = workspace.logicalDayStartHour ?? LOGICAL_DAY_START_HOUR;
    const maxTodayCap = workspace.maxTodayCap ?? FOCUS_CAP_TOTAL;
    const maxSpotlightGoals = workspace.maxSpotlightGoals ?? SPOTLIGHT_GOALS_CAP;
    const workweekPreset = workspace.workweekPreset ?? WorkweekPreset.SUN_THU;

    const now = new Date();
    const todayStart = getLogicalDayStart(now, timezone, startHour);
    const todayKey = getLogicalDateKey(now, timezone, startHour);
    const tomorrowKey = getNextLogicalDateKey(now, timezone, startHour);

    await this.materializeDailyGoalSteps(
      workspaceId,
      timezone,
      now,
      todayKey,
      workweekPreset,
      startHour,
      maxTodayCap,
    );
    await this.applyNightBriefForToday(
      workspace,
      todayKey,
      now,
      maxTodayCap,
    );

    const refreshedWorkspace =
      (await this.workspaceRepo.findOne({ where: { id: workspaceId } })) ?? workspace;

    const [
      openTasks,
      doneTodayRows,
      goals,
      recurringSteps,
      memoryNotesRows,
      recentDumpRows,
      latestSavePointRow,
      activeNightBriefRow,
      pendingNightBriefRow,
      lastSessionRow,
      lastTaskTouchRow,
    ] = await Promise.all([
      this.taskRepo.find({
        where: {
          workspaceId,
          bucket: In([TaskBucket.NOW, TaskBucket.TODAY, TaskBucket.LATER]),
        },
        order: { sortOrder: 'ASC', createdAt: 'ASC' },
      }),
      this.taskRepo.find({
        where: {
          workspaceId,
          bucket: TaskBucket.DONE,
          completedAt: MoreThanOrEqual(todayStart),
        },
        order: { completedAt: 'DESC' },
        take: 25,
      }),
      this.goalRepo.find({
        where: {
          workspaceId,
          status: In([GoalStatus.SPOTLIGHT, GoalStatus.PAUSED]),
        },
        order: { createdAt: 'ASC' },
      }),
      this.recurringRepo.find({
        where: { workspaceId },
        order: { createdAt: 'ASC' },
      }),
      this.parkedRepo.find({
        where: { workspaceId, archivedAt: IsNull() },
        order: { isPinned: 'DESC', createdAt: 'DESC' },
        take: 120,
      }),
      this.brainDumpRepo.find({
        where: { workspaceId },
        order: { createdAt: 'DESC' },
        take: 25,
      }),
      this.savePointRepo.findOne({
        where: { workspaceId },
        order: { createdAt: 'DESC' },
      }),
      this.nightBriefRepo.findOne({
        where: {
          workspaceId,
          targetLogicalDate: todayKey,
          appliedAt: Not(IsNull()),
        },
      }),
      this.nightBriefRepo.findOne({
        where: { workspaceId, targetLogicalDate: tomorrowKey },
      }),
      this.focusSessionRepo.findOne({
        where: { workspaceId },
        order: { startedAt: 'DESC' },
      }),
      this.taskRepo.findOne({
        where: { workspaceId },
        order: { lastTouchedAt: 'DESC' },
      }),
    ]);

    const allTaskRows = [...openTasks, ...doneTodayRows];
    const taskIds = allTaskRows.map((t) => t.id);
    const [steps, savePoints] =
      taskIds.length > 0
        ? await Promise.all([
            this.stepRepo.find({
              where: { workspaceId, taskId: In(taskIds), kind: MicroStepKind.WRAP_UP },
              order: { position: 'ASC' },
            }),
            this.savePointRepo.find({
              where: { workspaceId, taskId: In(taskIds) },
              order: { createdAt: 'DESC' },
            }),
          ])
        : [[], []];

    const goalTitleById = new Map(goals.map((g) => [g.id, g.title]));
    const taskTitleById = new Map(allTaskRows.map((t) => [t.id, t.title]));

    const missingLinkedTaskIds = [
      ...new Set(
        memoryNotesRows
          .map((n) => n.linkedTaskId ?? n.promotedTaskId)
          .filter((id): id is string => Boolean(id && !taskTitleById.has(id))),
      ),
    ];
    if (missingLinkedTaskIds.length > 0) {
      const extraTasks = await this.taskRepo.find({
        where: { workspaceId, id: In(missingLinkedTaskIds) },
      });
      for (const t of extraTasks) {
        taskTitleById.set(t.id, t.title);
      }
    }

    const missingGoalIds = [
      ...new Set(
        memoryNotesRows
          .map((n) => n.goalId)
          .filter((id): id is string => Boolean(id && !goalTitleById.has(id))),
      ),
    ];
    if (missingGoalIds.length > 0) {
      const extraGoals = await this.goalRepo.find({
        where: { workspaceId, id: In(missingGoalIds) },
      });
      for (const g of extraGoals) {
        goalTitleById.set(g.id, g.title);
      }
    }

    const stepsByTask = new Map<string, TaskMicroStepEntity[]>();
    for (const s of steps) {
      const list = stepsByTask.get(s.taskId) ?? [];
      list.push(s);
      stepsByTask.set(s.taskId, list);
    }

    const latestSpByTask = new Map<string, SavePointEntity>();
    for (const sp of savePoints) {
      if (!latestSpByTask.has(sp.taskId)) {
        latestSpByTask.set(sp.taskId, sp);
      }
    }

    const notesByTaskId = new Map<string, ParkedCaptureEntity[]>();
    const noteCountByGoalId = new Map<string, number>();
    for (const note of memoryNotesRows) {
      const linkedTaskId = note.linkedTaskId ?? note.promotedTaskId;
      if (linkedTaskId) {
        const list = notesByTaskId.get(linkedTaskId) ?? [];
        list.push(note);
        notesByTaskId.set(linkedTaskId, list);
      }
      if (note.goalId) {
        noteCountByGoalId.set(note.goalId, (noteCountByGoalId.get(note.goalId) ?? 0) + 1);
      }
    }

    const openTaskCountByGoal = new Map<string, number>();
    for (const t of openTasks) {
      if (t.goalId) {
        openTaskCountByGoal.set(t.goalId, (openTaskCountByGoal.get(t.goalId) ?? 0) + 1);
      }
    }

    const hydrateTask = (t: TaskEntity) =>
      toTaskDto(t, {
        goalTitle: t.goalId ? goalTitleById.get(t.goalId) ?? null : null,
        wrapUpSteps: stepsByTask.get(t.id) ?? [],
        latestSavePoint: latestSpByTask.get(t.id) ?? null,
        linkedNotes: notesByTaskId.get(t.id) ?? [],
      });

    const taskDtos = openTasks.map(hydrateTask);
    const doneToday = doneTodayRows.map(hydrateTask);

    const nowTask = taskDtos.find((t) => t.bucket === TaskBucket.NOW) ?? null;
    const todayQueue = taskDtos.filter((t) => t.bucket === TaskBucket.TODAY);
    const later = taskDtos.filter((t) => t.bucket === TaskBucket.LATER);

    const staleYesterday = openTasks
      .filter(
        (t) =>
          t.recurringStepId === null &&
          (t.bucket === TaskBucket.NOW || t.bucket === TaskBucket.TODAY) &&
          isFromPreviousLogicalDay(t.lastTouchedAt, now, timezone, startHour),
      )
      .map(hydrateTask);

    const recurringByGoal = new Map<string, ReturnType<typeof toRecurringStepDto>[]>();
    for (const r of recurringSteps) {
      const list = recurringByGoal.get(r.goalId) ?? [];
      list.push(toRecurringStepDto(r, todayKey));
      recurringByGoal.set(r.goalId, list);
    }

    const spotlightGoals = goals
      .filter((g) => g.status === GoalStatus.SPOTLIGHT)
      .map((g) =>
        toGoalDto(
          g,
          openTaskCountByGoal.get(g.id) ?? 0,
          recurringByGoal.get(g.id) ?? [],
          noteCountByGoalId.get(g.id) ?? 0,
        ),
      );
    const pausedGoals = goals
      .filter((g) => g.status === GoalStatus.PAUSED)
      .map((g) =>
        toGoalDto(
          g,
          openTaskCountByGoal.get(g.id) ?? 0,
          recurringByGoal.get(g.id) ?? [],
          noteCountByGoalId.get(g.id) ?? 0,
        ),
      );

    const memoryNotes = memoryNotesRows.map((n) => {
      const tid = n.linkedTaskId ?? n.promotedTaskId;
      return toMemoryNoteDto(n, {
        goalTitle: n.goalId ? goalTitleById.get(n.goalId) ?? null : null,
        linkedTaskTitle: tid ? taskTitleById.get(tid) ?? null : null,
      });
    });

    const upcomingCheckpoints = this.buildCheckpoints(now, openTasks, goals);

    let latestWorkspaceSavePoint = null;
    if (latestSavePointRow) {
      const spTask =
        allTaskRows.find((t) => t.id === latestSavePointRow.taskId) ??
        (await this.taskRepo.findOne({
          where: { id: latestSavePointRow.taskId, workspaceId },
        }));
      latestWorkspaceSavePoint = toSavePointDto(
        latestSavePointRow,
        spTask?.title ?? 'مهمة سابقة',
      );
    }

    const activityTimestamps = [
      lastSessionRow?.startedAt?.getTime(),
      recentDumpRows[0]?.createdAt?.getTime(),
      lastTaskTouchRow?.lastTouchedAt?.getTime(),
      refreshedWorkspace.currentEnergyUpdatedAt?.getTime(),
    ].filter((t): t is number => typeof t === 'number');

    const latestActivityMs =
      activityTimestamps.length > 0 ? Math.max(...activityTimestamps) : now.getTime();
    const daysSinceLastActivity = Math.max(
      0,
      Math.floor((todayStart.getTime() - latestActivityMs) / (24 * 60 * 60 * 1000)),
    );

    const needsDailyLaunch =
      Boolean(refreshedWorkspace.onboardingCompleted) &&
      (staleYesterday.length > 0 ||
        refreshedWorkspace.currentEnergyLogicalDate !== todayKey);

    return {
      focusProfile: toFocusProfileDto(refreshedWorkspace),
      nowTask,
      todayQueue,
      later,
      doneToday,
      parkingLot: memoryNotes,
      memoryNotes,
      recentDumps: recentDumpRows.map(toBrainDumpHistoryItemDto),
      goals: {
        spotlight: spotlightGoals,
        paused: pausedGoals,
      },
      upcomingCheckpoints,
      staleYesterday,
      latestWorkspaceSavePoint,
      focusCapCount: (nowTask ? 1 : 0) + todayQueue.length,
      focusCapMax: maxTodayCap,
      spotlightGoalsCapMax: maxSpotlightGoals,
      needsDailyLaunch,
      daysSinceLastActivity,
      activeNightBrief: activeNightBriefRow
        ? toNightBriefDto(activeNightBriefRow)
        : null,
      pendingNightBrief: pendingNightBriefRow
        ? toNightBriefDto(pendingNightBriefRow)
        : null,
    };
  }

  async createTask(workspaceId: string, dto: CreateTaskDto): Promise<TaskDto> {
    return this.dataSource.transaction(async (manager) => {
      const wsRepo = manager.getRepository(WorkspaceEntity);
      const taskRepo = manager.getRepository(TaskEntity);
      const goalRepo = manager.getRepository(GoalEntity);

      const ws = await wsRepo.findOne({ where: { id: workspaceId } });
      const maxTodayCap = ws?.maxTodayCap ?? FOCUS_CAP_TOTAL;

      let goalId: string | null = null;
      if (dto.goalId) {
        const goal = await goalRepo.findOne({
          where: { id: dto.goalId, workspaceId },
        });
        if (!goal) throw new NotFoundException('Goal not found');
        goalId = goal.id;
      }

      const trimmedTitle = dto.title.trim();
      const entryStep =
        dto.entryStep?.trim() ||
        `افتح ما يخص "${trimmedTitle.slice(0, 70)}" وابدأ بأول خطوة لمدة دقيقتين`;

      let bucket: TaskBucket;
      if (dto.bucket === TaskBucket.LATER) {
        bucket = TaskBucket.LATER;
      } else if (dto.bucket === TaskBucket.NOW) {
        const currentNow = await taskRepo.findOne({
          where: { workspaceId, bucket: TaskBucket.NOW },
        });
        if (currentNow) {
          await closeActiveSessionsForTask(manager, workspaceId, currentNow.id, new Date());
          const todayCount = await taskRepo.count({
            where: { workspaceId, bucket: TaskBucket.TODAY },
          });
          currentNow.bucket =
            todayCount < maxTodayCap - 1 ? TaskBucket.TODAY : TaskBucket.LATER;
          currentNow.lastTouchedAt = new Date();
          await taskRepo.save(currentNow);
        }
        bucket = TaskBucket.NOW;
      } else {
        bucket = await resolveNextFocusBucket(manager, workspaceId, maxTodayCap);
      }

      const dueAt = dto.dueAt ? new Date(dto.dueAt) : null;
      const estimatedMinutes = dto.estimatedMinutes ?? 10;
      const energyCost =
        dto.energyCost ??
        (estimatedMinutes <= 5 ? TaskEnergyCost.LOW : TaskEnergyCost.MEDIUM);

      const maxSortRow = await taskRepo
        .createQueryBuilder('t')
        .select('COALESCE(MAX(t.sort_order), 0)', 'max')
        .where('t.workspace_id = :workspaceId AND t.bucket = :bucket', {
          workspaceId,
          bucket,
        })
        .getRawOne<{ max: string }>();

      const saved = await taskRepo.save(
        taskRepo.create({
          workspaceId,
          goalId,
          title: trimmedTitle,
          bucket,
          entryStep,
          estimatedMinutes,
          energyCost,
          dueAt,
          checkpointAt: computeCheckpointAt(dueAt),
          sortOrder: Number(maxSortRow?.max ?? 0) + 1,
          lastTouchedAt: new Date(),
        }),
      );

      return this.hydrateTaskDtoWithManager(manager, workspaceId, saved);
    });
  }

  async sweepStaleTasks(
    workspaceId: string,
    timezone: string,
    dto: SweepStaleTasksDto,
  ): Promise<{ affectedCount: number }> {
    const workspace = await this.workspaceRepo.findOne({ where: { id: workspaceId } });
    const startHour = workspace?.logicalDayStartHour ?? LOGICAL_DAY_START_HOUR;
    const now = new Date();

    return this.dataSource.transaction(async (manager) => {
      const taskRepo = manager.getRepository(TaskEntity);
      const parkedRepo = manager.getRepository(ParkedCaptureEntity);

      const candidates = await taskRepo.find({
        where: {
          workspaceId,
          recurringStepId: IsNull(),
          bucket: In([TaskBucket.NOW, TaskBucket.TODAY]),
          ...(dto.taskIds && dto.taskIds.length > 0 ? { id: In(dto.taskIds) } : {}),
        },
      });

      const stale = candidates.filter((t) =>
        isFromPreviousLogicalDay(t.lastTouchedAt, now, timezone, startHour),
      );

      for (const task of stale) {
        if (dto.action === StaleSweepAction.KEEP_TODAY) {
          task.lastTouchedAt = now;
          await taskRepo.save(task);
          continue;
        }

        if (task.bucket === TaskBucket.NOW) {
          await closeActiveSessionsForTask(manager, workspaceId, task.id, now);
        }

        if (dto.action === StaleSweepAction.MOVE_LATER) {
          task.bucket = TaskBucket.LATER;
          task.lastTouchedAt = now;
          await taskRepo.save(task);
          continue;
        }

        if (dto.action === StaleSweepAction.ARCHIVE_TO_MEMORY) {
          await parkedRepo.save(
            parkedRepo.create({
              workspaceId,
              title: task.title,
              body: `منقول من قائمة اليوم: ${task.entryStep}`,
              kind: MemoryNoteKind.IDEA,
              tags: ['مؤجلة'],
              goalId: task.goalId,
              linkedTaskId: null,
              promotedTaskId: null,
            }),
          );
          task.bucket = TaskBucket.LET_GO;
          task.lastTouchedAt = now;
          await taskRepo.save(task);
          continue;
        }

        task.bucket = TaskBucket.LET_GO;
        task.lastTouchedAt = now;
        await taskRepo.save(task);
      }

      if (dto.action !== StaleSweepAction.KEEP_TODAY) {
        const hasNow = await taskRepo.exist({
          where: { workspaceId, bucket: TaskBucket.NOW },
        });
        if (!hasNow) {
          const nextQueued = await taskRepo.findOne({
            where: { workspaceId, bucket: TaskBucket.TODAY },
            order: { sortOrder: 'ASC', createdAt: 'ASC' },
          });
          if (nextQueued) {
            nextQueued.bucket = TaskBucket.NOW;
            nextQueued.lastTouchedAt = now;
            await taskRepo.save(nextQueued);
          }
        }
      }

      return { affectedCount: stale.length };
    });
  }

  async pickEasierTask(workspaceId: string): Promise<TaskDto | null> {
    return this.dataSource.transaction(async (manager) => {
      const wsRepo = manager.getRepository(WorkspaceEntity);
      const taskRepo = manager.getRepository(TaskEntity);
      const ws = await wsRepo.findOne({ where: { id: workspaceId } });
      const maxTodayCap = ws?.maxTodayCap ?? FOCUS_CAP_TOTAL;

      const candidates = await taskRepo.find({
        where: {
          workspaceId,
          bucket: In([TaskBucket.TODAY, TaskBucket.LATER]),
        },
        order: { sortOrder: 'ASC', createdAt: 'ASC' },
      });
      if (candidates.length === 0) {
        return null;
      }

      candidates.sort((a, b) => {
        const rankDiff =
          ENERGY_COST_RANK[a.energyCost ?? TaskEnergyCost.MEDIUM] -
          ENERGY_COST_RANK[b.energyCost ?? TaskEnergyCost.MEDIUM];
        if (rankDiff !== 0) return rankDiff;
        const minDiff = a.estimatedMinutes - b.estimatedMinutes;
        if (minDiff !== 0) return minDiff;
        if (a.bucket !== b.bucket) {
          return a.bucket === TaskBucket.TODAY ? -1 : 1;
        }
        return a.sortOrder - b.sortOrder;
      });

      const chosen = candidates[0];
      const now = new Date();
      const currentNow = await taskRepo.findOne({
        where: { workspaceId, bucket: TaskBucket.NOW, id: Not(chosen.id) },
      });

      if (currentNow) {
        await closeActiveSessionsForTask(manager, workspaceId, currentNow.id, now);
        const todayCountWithoutChosen = await taskRepo.count({
          where: {
            workspaceId,
            bucket: TaskBucket.TODAY,
            id: Not(chosen.id),
          },
        });
        currentNow.bucket =
          todayCountWithoutChosen < maxTodayCap - 1
            ? TaskBucket.TODAY
            : TaskBucket.LATER;
        currentNow.lastTouchedAt = now;
        await taskRepo.save(currentNow);
      }

      chosen.bucket = TaskBucket.NOW;
      chosen.lastTouchedAt = now;
      const saved = await taskRepo.save(chosen);
      return this.hydrateTaskDtoWithManager(manager, workspaceId, saved);
    });
  }

  async updateTask(
    workspaceId: string,
    taskId: string,
    dto: UpdateTaskDto,
  ): Promise<TaskDto> {
    return this.dataSource.transaction(async (manager) => {
      const wsRepo = manager.getRepository(WorkspaceEntity);
      const taskRepo = manager.getRepository(TaskEntity);
      const goalRepo = manager.getRepository(GoalEntity);

      const [ws, task] = await Promise.all([
        wsRepo.findOne({ where: { id: workspaceId } }),
        taskRepo.findOne({ where: { id: taskId, workspaceId } }),
      ]);
      if (!task) {
        throw new NotFoundException('Task not found');
      }

      const maxTodayCap = ws?.maxTodayCap ?? FOCUS_CAP_TOTAL;
      const previousBucket = task.bucket;

      if (dto.title !== undefined) task.title = dto.title.trim();
      if (dto.entryStep !== undefined) task.entryStep = dto.entryStep.trim();
      if (dto.sortOrder !== undefined) task.sortOrder = dto.sortOrder;
      if (dto.estimatedMinutes !== undefined) task.estimatedMinutes = dto.estimatedMinutes;
      if (dto.energyCost !== undefined) task.energyCost = dto.energyCost;

      if (dto.goalId !== undefined) {
        if (dto.goalId === null) {
          task.goalId = null;
        } else {
          const goal = await goalRepo.findOne({
            where: { id: dto.goalId, workspaceId },
          });
          if (!goal) throw new NotFoundException('Goal not found');
          task.goalId = goal.id;
        }
      }

      if (dto.dueAt !== undefined) {
        task.dueAt = dto.dueAt ? new Date(dto.dueAt) : null;
        task.checkpointAt = computeCheckpointAt(task.dueAt);
      }

      if (dto.bucket !== undefined && dto.bucket !== previousBucket) {
        await this.applyBucketTransition(
          manager,
          workspaceId,
          task,
          previousBucket,
          dto.bucket,
          maxTodayCap,
          dto.swapWithTaskId,
        );
      } else {
        task.lastTouchedAt = new Date();
      }

      const saved = await taskRepo.save(task);
      return this.hydrateTaskDtoWithManager(manager, workspaceId, saved);
    });
  }

  async deleteTask(workspaceId: string, taskId: string): Promise<{ deleted: true }> {
    return this.dataSource.transaction(async (manager) => {
      const taskRepo = manager.getRepository(TaskEntity);
      const task = await taskRepo.findOne({ where: { id: taskId, workspaceId } });
      if (!task) {
        throw new NotFoundException('Task not found');
      }

      const now = new Date();
      await closeActiveSessionsForTask(manager, workspaceId, task.id, now);
      const wasNow = task.bucket === TaskBucket.NOW;
      await taskRepo.remove(task);

      if (wasNow) {
        const nextQueued = await taskRepo.findOne({
          where: { workspaceId, bucket: TaskBucket.TODAY },
          order: { sortOrder: 'ASC', createdAt: 'ASC' },
        });
        if (nextQueued) {
          nextQueued.bucket = TaskBucket.NOW;
          nextQueued.lastTouchedAt = now;
          await taskRepo.save(nextQueued);
        }
      }

      return { deleted: true };
    });
  }

  async shrinkEntryStep(workspaceId: string, taskId: string): Promise<TaskDto> {
    const [ws, task] = await Promise.all([
      this.workspaceRepo.findOne({ where: { id: workspaceId } }),
      this.taskRepo.findOne({ where: { id: taskId, workspaceId } }),
    ]);
    if (!task) {
      throw new NotFoundException('Task not found');
    }

    const coachingTone = ws?.coachingTone ?? CoachingTone.WARM;
    const result = await this.aiRouter.completeStructured(
      AiPrompts.unblock(task.title, task.entryStep, coachingTone),
      UnblockSchema,
      {
        workspaceId,
        cacheKey: `unblock:${workspaceId}:${coachingTone}:${task.title}:${task.entryStep}`,
        fallbackInput: {
          taskTitle: task.title,
          currentEntryStep: task.entryStep,
          coachingTone,
        },
      },
    );

    task.entryStep = result.data.entryStep;
    task.estimatedMinutes = result.data.estimatedMinutes ?? 2;
    task.lastTouchedAt = new Date();
    const saved = await this.taskRepo.save(task);

    return this.hydrateTaskDtoWithManager(this.dataSource.manager, workspaceId, saved);
  }

  async getOrCreateClose10(workspaceId: string, taskId: string): Promise<TaskDto> {
    const [ws, task] = await Promise.all([
      this.workspaceRepo.findOne({ where: { id: workspaceId } }),
      this.taskRepo.findOne({ where: { id: taskId, workspaceId } }),
    ]);
    if (!task) {
      throw new NotFoundException('Task not found');
    }

    const existing = await this.stepRepo.find({
      where: { workspaceId, taskId: task.id, kind: MicroStepKind.WRAP_UP },
      order: { position: 'ASC' },
    });

    if (existing.length > 0) {
      return this.hydrateTaskDtoWithManager(this.dataSource.manager, workspaceId, task, existing);
    }

    const coachingTone = ws?.coachingTone ?? CoachingTone.WARM;
    const aiResult = await this.aiRouter.completeStructured(
      AiPrompts.wrapUp(task.title, coachingTone),
      WrapUpSchema,
      {
        workspaceId,
        cacheKey: `wrap_up:${workspaceId}:${coachingTone}:${task.title}`,
        fallbackInput: { taskTitle: task.title, coachingTone },
      },
    );

    const entities = aiResult.data.steps.map((label, idx) =>
      this.stepRepo.create({
        workspaceId,
        taskId: task.id,
        kind: MicroStepKind.WRAP_UP,
        label,
        isDone: false,
        position: idx,
      }),
    );
    const savedSteps = await this.stepRepo.save(entities);

    task.lastTouchedAt = new Date();
    await this.taskRepo.save(task);

    return this.hydrateTaskDtoWithManager(this.dataSource.manager, workspaceId, task, savedSteps);
  }

  async toggleMicroStep(
    workspaceId: string,
    taskId: string,
    stepId: string,
    dto: ToggleMicroStepDto,
  ): Promise<MicroStepDto> {
    const task = await this.taskRepo.findOne({ where: { id: taskId, workspaceId } });
    if (!task) {
      throw new NotFoundException('Task not found');
    }

    const step = await this.stepRepo.findOne({ where: { id: stepId, taskId, workspaceId } });
    if (!step) {
      throw new NotFoundException('Micro step not found');
    }

    step.isDone = dto.isDone;
    const saved = await this.stepRepo.save(step);
    task.lastTouchedAt = new Date();
    await this.taskRepo.save(task);

    return toMicroStepDto(saved);
  }

  private async hydrateTaskDtoWithManager(
    manager: DataSource['manager'],
    workspaceId: string,
    task: TaskEntity,
    preloadedSteps?: TaskMicroStepEntity[],
  ): Promise<TaskDto> {
    const [goal, wrapUpSteps, latestSavePoint, linkedNotes] = await Promise.all([
      task.goalId
        ? manager.getRepository(GoalEntity).findOne({ where: { id: task.goalId, workspaceId } })
        : Promise.resolve(null),
      preloadedSteps
        ? Promise.resolve(preloadedSteps)
        : manager.getRepository(TaskMicroStepEntity).find({
            where: { workspaceId, taskId: task.id, kind: MicroStepKind.WRAP_UP },
            order: { position: 'ASC' },
          }),
      manager.getRepository(SavePointEntity).findOne({
        where: { workspaceId, taskId: task.id },
        order: { createdAt: 'DESC' },
      }),
      manager.getRepository(ParkedCaptureEntity).find({
        where: { workspaceId, linkedTaskId: task.id, archivedAt: IsNull() },
        order: { createdAt: 'DESC' },
      }),
    ]);

    return toTaskDto(task, {
      goalTitle: goal?.title ?? null,
      wrapUpSteps,
      latestSavePoint,
      linkedNotes,
    });
  }

  private async applyBucketTransition(
    manager: DataSource['manager'],
    workspaceId: string,
    task: TaskEntity,
    previousBucket: TaskBucket,
    nextBucket: TaskBucket,
    maxTodayCap: number,
    swapWithTaskId?: string,
  ): Promise<void> {
    const taskRepo = manager.getRepository(TaskEntity);
    const goalRepo = manager.getRepository(GoalEntity);
    const now = new Date();
    const todayQueueCap = Math.max(1, maxTodayCap - 1);

    if (previousBucket === TaskBucket.DONE && nextBucket !== TaskBucket.DONE) {
      task.completedAt = null;
      if (task.goalId) {
        const goal = await goalRepo.findOne({ where: { id: task.goalId, workspaceId } });
        if (goal && goal.completedStepsCount > 0) {
          goal.completedStepsCount -= 1;
          await goalRepo.save(goal);
        }
      }
      if (task.recurringStepId && task.recurringLogicalDate) {
        const recurringRepo = manager.getRepository(GoalRecurringStepEntity);
        const rec = await recurringRepo.findOne({
          where: { id: task.recurringStepId, workspaceId },
        });
        if (rec && rec.lastCompletedLogicalDate === task.recurringLogicalDate) {
          rec.lastCompletedLogicalDate = null;
          await recurringRepo.save(rec);
        }
      }
    }

    if (nextBucket === TaskBucket.DONE || nextBucket === TaskBucket.LET_GO) {
      task.bucket = nextBucket;
      task.completedAt = nextBucket === TaskBucket.DONE ? now : null;
      task.lastTouchedAt = now;

      if (nextBucket === TaskBucket.DONE && task.goalId) {
        await goalRepo.increment({ id: task.goalId, workspaceId }, 'completedStepsCount', 1);
      }

      if (nextBucket === TaskBucket.DONE && task.recurringStepId && task.recurringLogicalDate) {
        await manager.getRepository(GoalRecurringStepEntity).update(
          { id: task.recurringStepId, workspaceId },
          { lastCompletedLogicalDate: task.recurringLogicalDate },
        );
      }

      if (previousBucket === TaskBucket.NOW) {
        await closeActiveSessionsForTask(manager, workspaceId, task.id, now);
        const nextQueued = await taskRepo.findOne({
          where: { workspaceId, bucket: TaskBucket.TODAY },
          order: { sortOrder: 'ASC', createdAt: 'ASC' },
        });
        if (nextQueued) {
          nextQueued.bucket = TaskBucket.NOW;
          nextQueued.lastTouchedAt = now;
          await taskRepo.save(nextQueued);
        }
      }
      return;
    }

    if (nextBucket === TaskBucket.NOW) {
      const currentNow = await taskRepo.findOne({
        where: { workspaceId, bucket: TaskBucket.NOW, id: Not(task.id) },
      });
      if (currentNow) {
        await closeActiveSessionsForTask(manager, workspaceId, currentNow.id, now);
        const todayCount = await taskRepo.count({
          where: { workspaceId, bucket: TaskBucket.TODAY, id: Not(task.id) },
        });
        currentNow.bucket =
          todayCount < todayQueueCap ? TaskBucket.TODAY : TaskBucket.LATER;
        currentNow.lastTouchedAt = now;
        await taskRepo.save(currentNow);
      }
      task.bucket = TaskBucket.NOW;
      task.lastTouchedAt = now;
      return;
    }

    if (nextBucket === TaskBucket.TODAY) {
      if (previousBucket === TaskBucket.NOW) {
        const todayCount = await taskRepo.count({
          where: { workspaceId, bucket: TaskBucket.TODAY, id: Not(task.id) },
        });
        if (todayCount >= todayQueueCap) {
          throw new BadRequestException(`Today queue cap (${todayQueueCap}) reached`);
        }
        task.bucket = TaskBucket.TODAY;
        task.lastTouchedAt = now;
        return;
      }

      const activeCount = await taskRepo.count({
        where: {
          workspaceId,
          bucket: In([TaskBucket.NOW, TaskBucket.TODAY]),
          id: Not(task.id),
        },
      });
      if (activeCount >= maxTodayCap) {
        if (!swapWithTaskId) {
          throw new BadRequestException(
            `Focus cap (${maxTodayCap}) reached; swapWithTaskId required or keep in Later`,
          );
        }
        const swapTarget = await taskRepo.findOne({
          where: {
            id: swapWithTaskId,
            workspaceId,
            bucket: In([TaskBucket.NOW, TaskBucket.TODAY]),
          },
        });
        if (!swapTarget) {
          throw new NotFoundException('Target task to swap not found');
        }
        task.bucket = swapTarget.bucket === TaskBucket.NOW ? TaskBucket.NOW : TaskBucket.TODAY;
        swapTarget.bucket = TaskBucket.LATER;
        swapTarget.lastTouchedAt = now;
        await taskRepo.save(swapTarget);
      } else {
        const hasNow = await taskRepo.exist({
          where: { workspaceId, bucket: TaskBucket.NOW, id: Not(task.id) },
        });
        task.bucket = hasNow ? TaskBucket.TODAY : TaskBucket.NOW;
      }
      task.lastTouchedAt = now;
      return;
    }

    task.bucket = nextBucket;
    task.lastTouchedAt = now;
  }

  private buildCheckpoints(
    now: Date,
    openTasks: TaskEntity[],
    goals: GoalEntity[],
  ): CheckpointItemDto[] {
    const windowCutoffMs = now.getTime() + CHECKPOINT_WINDOW_HOURS * 60 * 60 * 1000;
    const items: CheckpointItemDto[] = [];

    const pushIfInWindow = (
      kind: 'TASK' | 'GOAL',
      id: string,
      title: string,
      due: Date | null,
      checkpoint: Date | null,
    ) => {
      if (!due || !checkpoint || due.getTime() > windowCutoffMs) return;
      items.push({
        kind,
        id,
        title,
        dueAt: due.toISOString(),
        checkpointAt: checkpoint.toISOString(),
        hoursRemaining: Math.max(
          0,
          Math.round((due.getTime() - now.getTime()) / (60 * 60 * 1000)),
        ),
      });
    };

    for (const t of openTasks) {
      pushIfInWindow('TASK', t.id, t.title, t.dueAt, t.checkpointAt);
    }

    for (const g of goals) {
      if (g.horizon !== GoalHorizon.SHORT) continue;
      pushIfInWindow('GOAL', g.id, g.title, g.targetAt, g.checkpointAt);
    }

    return items.sort(
      (a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime(),
    );
  }

  private async materializeDailyGoalSteps(
    workspaceId: string,
    timezone: string,
    now: Date,
    todayKey: string,
    workweekPreset: WorkweekPreset,
    startHour: number,
    maxTodayCap: number,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const taskRepo = manager.getRepository(TaskEntity);
      const goalRepo = manager.getRepository(GoalEntity);
      const recurringRepo = manager.getRepository(GoalRecurringStepEntity);

      // Silently retire unfinished recurring tasks from prior Logical Days (zero shame)
      const staleRecurring = await taskRepo.find({
        where: {
          workspaceId,
          bucket: In([TaskBucket.NOW, TaskBucket.TODAY, TaskBucket.LATER]),
          recurringStepId: Not(IsNull()),
        },
      });
      for (const oldTask of staleRecurring) {
        if (oldTask.recurringLogicalDate === todayKey) continue;
        if (oldTask.bucket === TaskBucket.NOW) {
          await closeActiveSessionsForTask(manager, workspaceId, oldTask.id, now);
        }
        oldTask.bucket = TaskBucket.LET_GO;
        oldTask.lastTouchedAt = now;
        await taskRepo.save(oldTask);
      }

      const spotlightGoals = await goalRepo.find({
        where: { workspaceId, status: GoalStatus.SPOTLIGHT },
      });
      if (spotlightGoals.length === 0) return;

      const activeRules = await recurringRepo.find({
        where: {
          workspaceId,
          goalId: In(spotlightGoals.map((g) => g.id)),
          isActive: true,
        },
        order: { createdAt: 'ASC' },
      });

      for (const rule of activeRules) {
        if (rule.lastSpawnedLogicalDate === todayKey) continue;
        await spawnTaskForRecurringStep(manager, workspaceId, rule, now, timezone, {
          workweekPreset,
          startHour,
          maxTodayCap,
        });
      }
    });
  }

  private async applyNightBriefForToday(
    workspace: WorkspaceEntity,
    todayKey: string,
    now: Date,
    maxTodayCap: number,
  ): Promise<void> {
    const workspaceId = workspace.id;
    const todayQueueCap = Math.max(1, maxTodayCap - 1);

    await this.dataSource.transaction(async (manager) => {
      const briefRepo = manager.getRepository(NightBriefEntity);
      const taskRepo = manager.getRepository(TaskEntity);
      const wsRepo = manager.getRepository(WorkspaceEntity);

      const brief = await briefRepo.findOne({
        where: {
          workspaceId,
          targetLogicalDate: todayKey,
          appliedAt: IsNull(),
        },
      });
      if (!brief) return;

      let targetTask: TaskEntity | null = brief.taskId
        ? await taskRepo.findOne({
            where: {
              id: brief.taskId,
              workspaceId,
              bucket: In([TaskBucket.NOW, TaskBucket.TODAY, TaskBucket.LATER]),
            },
          })
        : null;

      if (!targetTask || targetTask.bucket !== TaskBucket.NOW) {
        const currentNowTasks = await taskRepo.find({
          where: { workspaceId, bucket: TaskBucket.NOW },
        });
        for (const prev of currentNowTasks) {
          if (targetTask && prev.id === targetTask.id) continue;
          await closeActiveSessionsForTask(manager, workspaceId, prev.id, now);
          prev.bucket = TaskBucket.TODAY;
          prev.sortOrder = 0;
          await taskRepo.save(prev);
        }
      }

      if (!targetTask) {
        targetTask = await taskRepo.save(
          taskRepo.create({
            workspaceId,
            title: brief.firstMoveTitle,
            bucket: TaskBucket.NOW,
            entryStep: 'افتح الخطوة الأولى لمدة دقيقتين فقط',
            estimatedMinutes: 5,
            energyCost: TaskEnergyCost.LOW,
            sortOrder: 0,
            lastTouchedAt: now,
          }),
        );
      } else {
        targetTask.bucket = TaskBucket.NOW;
        targetTask.sortOrder = 0;
        targetTask.lastTouchedAt = now;
        targetTask = await taskRepo.save(targetTask);
      }

      const todayTasks = await taskRepo.find({
        where: { workspaceId, bucket: TaskBucket.TODAY },
        order: { sortOrder: 'ASC', createdAt: 'ASC' },
      });
      if (todayTasks.length > todayQueueCap) {
        for (const extra of todayTasks.slice(todayQueueCap)) {
          extra.bucket = TaskBucket.LATER;
          await taskRepo.save(extra);
        }
      }

      brief.taskId = targetTask.id;
      brief.appliedAt = now;
      await briefRepo.save(brief);

      if (workspace.currentEnergyLogicalDate !== todayKey) {
        await wsRepo.update(
          { id: workspaceId },
          {
            currentEnergy: mapMorningToEnergyState(brief.morningEnergy),
            currentEnergyLogicalDate: todayKey,
            currentEnergyUpdatedAt: now,
          },
        );
      }
    });
  }
}
