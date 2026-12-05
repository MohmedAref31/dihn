import {
  CHECKPOINT_WINDOW_HOURS,
  CheckpointItemDto,
  CockpitBoardDto,
  FOCUS_CAP_TOTAL,
  GoalHorizon,
  GoalStatus,
  MicroStepDto,
  MicroStepKind,
  TaskBucket,
  TaskDto,
  TODAY_QUEUE_CAP,
  UnblockSchema,
  WrapUpSchema,
} from '@adhd-sec-brain/shared';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Not, Repository } from 'typeorm';
import {
  toGoalDto,
  toMicroStepDto,
  toNightBriefDto,
  toParkedCaptureDto,
  toRecurringStepDto,
  toSavePointDto,
  toTaskDto,
} from '../../common/mappers/domain-mappers';
import {
  computeCheckpointAt,
  getLogicalDateKey,
  getNextLogicalDateKey,
  isFromPreviousLogicalDay,
} from '../../common/utils/logical-day.util';
import {
  GoalEntity,
  GoalRecurringStepEntity,
  NightBriefEntity,
  ParkedCaptureEntity,
  SavePointEntity,
  TaskEntity,
  TaskMicroStepEntity,
} from '../../database/entities/index';
import { AiPrompts } from '../ai/ai-prompts';
import { closeActiveSessionsForTask } from '../focus/focus-session.helper';
import { AiRouterService } from '../ai/ai-router.service';
import { spawnTaskForRecurringStep } from '../goals/recurring-materializer.helper';
import { ToggleMicroStepDto, UpdateTaskDto } from './tasks.dto';

@Injectable()
export class TasksService {
  constructor(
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
    private readonly aiRouter: AiRouterService,
    private readonly dataSource: DataSource,
  ) {}

  async getBoard(workspaceId: string, timezone: string): Promise<CockpitBoardDto> {
    const now = new Date();
    const todayKey = getLogicalDateKey(now, timezone);
    const tomorrowKey = getNextLogicalDateKey(now, timezone);

    await this.materializeDailyGoalSteps(workspaceId, timezone, now, todayKey);
    await this.applyNightBriefForToday(workspaceId, todayKey, now);

    const [
      openTasks,
      goals,
      recurringSteps,
      parkedCaptures,
      latestSavePointRow,
      activeNightBriefRow,
      pendingNightBriefRow,
    ] = await Promise.all([
        this.taskRepo.find({
          where: {
            workspaceId,
            bucket: In([TaskBucket.NOW, TaskBucket.TODAY, TaskBucket.LATER]),
          },
          order: { sortOrder: 'ASC', createdAt: 'ASC' },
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
          where: { workspaceId, promotedTaskId: IsNull() },
          order: { createdAt: 'DESC' },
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
      ]);

    const taskIds = openTasks.map((t) => t.id);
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

    const openTaskCountByGoal = new Map<string, number>();
    for (const t of openTasks) {
      if (t.goalId) {
        openTaskCountByGoal.set(t.goalId, (openTaskCountByGoal.get(t.goalId) ?? 0) + 1);
      }
    }

    const taskDtos = openTasks.map((t) =>
      toTaskDto(t, {
        goalTitle: t.goalId ? goalTitleById.get(t.goalId) ?? null : null,
        wrapUpSteps: stepsByTask.get(t.id) ?? [],
        latestSavePoint: latestSpByTask.get(t.id) ?? null,
      }),
    );

    const nowTask = taskDtos.find((t) => t.bucket === TaskBucket.NOW) ?? null;
    const todayQueue = taskDtos.filter((t) => t.bucket === TaskBucket.TODAY);
    const later = taskDtos.filter((t) => t.bucket === TaskBucket.LATER);

    const staleYesterday = openTasks
      .filter(
        (t) =>
          t.recurringStepId === null &&
          (t.bucket === TaskBucket.NOW || t.bucket === TaskBucket.TODAY) &&
          isFromPreviousLogicalDay(t.lastTouchedAt, now, timezone),
      )
      .map((t) =>
        toTaskDto(t, {
          goalTitle: t.goalId ? goalTitleById.get(t.goalId) ?? null : null,
          wrapUpSteps: stepsByTask.get(t.id) ?? [],
          latestSavePoint: latestSpByTask.get(t.id) ?? null,
        }),
      );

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
        ),
      );
    const pausedGoals = goals
      .filter((g) => g.status === GoalStatus.PAUSED)
      .map((g) =>
        toGoalDto(
          g,
          openTaskCountByGoal.get(g.id) ?? 0,
          recurringByGoal.get(g.id) ?? [],
        ),
      );

    const upcomingCheckpoints = this.buildCheckpoints(now, openTasks, goals);

    let latestWorkspaceSavePoint = null;
    if (latestSavePointRow) {
      const spTask =
        openTasks.find((t) => t.id === latestSavePointRow.taskId) ??
        (await this.taskRepo.findOne({
          where: { id: latestSavePointRow.taskId, workspaceId },
        }));
      latestWorkspaceSavePoint = toSavePointDto(
        latestSavePointRow,
        spTask?.title ?? 'مهمة سابقة',
      );
    }

    return {
      nowTask,
      todayQueue,
      later,
      parkingLot: parkedCaptures.map(toParkedCaptureDto),
      goals: {
        spotlight: spotlightGoals,
        paused: pausedGoals,
      },
      upcomingCheckpoints,
      staleYesterday,
      latestWorkspaceSavePoint,
      focusCapCount: (nowTask ? 1 : 0) + todayQueue.length,
      activeNightBrief: activeNightBriefRow
        ? toNightBriefDto(activeNightBriefRow)
        : null,
      pendingNightBrief: pendingNightBriefRow
        ? toNightBriefDto(pendingNightBriefRow)
        : null,
    };
  }

  async updateTask(
    workspaceId: string,
    taskId: string,
    dto: UpdateTaskDto,
  ): Promise<TaskDto> {
    return this.dataSource.transaction(async (manager) => {
      const taskRepo = manager.getRepository(TaskEntity);
      const goalRepo = manager.getRepository(GoalEntity);

      const task = await taskRepo.findOne({ where: { id: taskId, workspaceId } });
      if (!task) {
        throw new NotFoundException('Task not found');
      }

      const previousBucket = task.bucket;

      if (dto.title !== undefined) task.title = dto.title.trim();
      if (dto.entryStep !== undefined) task.entryStep = dto.entryStep.trim();
      if (dto.sortOrder !== undefined) task.sortOrder = dto.sortOrder;
      if (dto.estimatedMinutes !== undefined) task.estimatedMinutes = dto.estimatedMinutes;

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
    const task = await this.taskRepo.findOne({ where: { id: taskId, workspaceId } });
    if (!task) {
      throw new NotFoundException('Task not found');
    }

    const result = await this.aiRouter.completeStructured(
      AiPrompts.unblock(task.title, task.entryStep),
      UnblockSchema,
      {
        workspaceId,
        cacheKey: `unblock:${workspaceId}:${task.title}:${task.entryStep}`,
        fallbackInput: { taskTitle: task.title, currentEntryStep: task.entryStep },
      },
    );

    task.entryStep = result.data.entryStep;
    task.estimatedMinutes = result.data.estimatedMinutes ?? 2;
    task.lastTouchedAt = new Date();
    const saved = await this.taskRepo.save(task);

    return this.hydrateTaskDtoWithManager(this.dataSource.manager, workspaceId, saved);
  }

  async getOrCreateClose10(workspaceId: string, taskId: string): Promise<TaskDto> {
    const task = await this.taskRepo.findOne({ where: { id: taskId, workspaceId } });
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

    const aiResult = await this.aiRouter.completeStructured(
      AiPrompts.wrapUp(task.title),
      WrapUpSchema,
      {
        workspaceId,
        cacheKey: `wrap_up:${workspaceId}:${task.title}`,
        fallbackInput: { taskTitle: task.title },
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
    const [goal, wrapUpSteps, latestSavePoint] = await Promise.all([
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
    ]);

    return toTaskDto(task, {
      goalTitle: goal?.title ?? null,
      wrapUpSteps,
      latestSavePoint,
    });
  }

  private async applyBucketTransition(
    manager: DataSource['manager'],
    workspaceId: string,
    task: TaskEntity,
    previousBucket: TaskBucket,
    nextBucket: TaskBucket,
    swapWithTaskId?: string,
  ): Promise<void> {
    const taskRepo = manager.getRepository(TaskEntity);
    const goalRepo = manager.getRepository(GoalEntity);
    const now = new Date();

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
          todayCount < TODAY_QUEUE_CAP ? TaskBucket.TODAY : TaskBucket.LATER;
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
        if (todayCount >= TODAY_QUEUE_CAP) {
          throw new BadRequestException('Today queue cap (2) reached');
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
      if (activeCount >= FOCUS_CAP_TOTAL) {
        if (!swapWithTaskId) {
          throw new BadRequestException(
            'Focus cap (3) reached; swapWithTaskId required or keep in Later',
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
        await spawnTaskForRecurringStep(manager, workspaceId, rule, now, timezone);
      }
    });
  }

  private async applyNightBriefForToday(
    workspaceId: string,
    todayKey: string,
    now: Date,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const briefRepo = manager.getRepository(NightBriefEntity);
      const taskRepo = manager.getRepository(TaskEntity);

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
      if (todayTasks.length > TODAY_QUEUE_CAP) {
        for (const extra of todayTasks.slice(TODAY_QUEUE_CAP)) {
          extra.bucket = TaskBucket.LATER;
          await taskRepo.save(extra);
        }
      }

      brief.taskId = targetTask.id;
      brief.appliedAt = now;
      await briefRepo.save(brief);
    });
  }
}
