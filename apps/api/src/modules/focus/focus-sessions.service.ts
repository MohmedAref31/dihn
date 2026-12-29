import {
  DailyFocusBucketDto,
  FocusSessionDto,
  FocusSessionMode,
  FocusSessionStatus,
  FocusStatsDto,
  GoalFocusBreakdownDto,
  LOGICAL_DAY_START_HOUR,
  MAX_PRAYER_ANCHOR_SECONDS,
  TaskBucket,
} from '@adhd-sec-brain/shared';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, MoreThanOrEqual, Repository } from 'typeorm';
import {
  getLocalHour,
  getLogicalDayStart,
} from '../../common/utils/logical-day.util';
import {
  FocusSessionEntity,
  GoalEntity,
  TaskEntity,
  WorkspaceEntity,
} from '../../database/entities/index';
import {
  ExtendFocusSessionDto,
  FinishFocusSessionDto,
  StartFocusSessionDto,
} from './focus.dto';
import {
  computeElapsedFocusSeconds,
  finalizeFocusSession,
  toFocusSessionDto,
} from './focus-session.helper';

const HOUR_WINDOWS = [
  { key: 'early', labelAr: 'الصباح الباكر (٤ إلى ٩ ص)', match: (h: number) => h >= 4 && h < 9 },
  { key: 'morning', labelAr: 'فترة الضحى (٩ ص إلى ١ ظ)', match: (h: number) => h >= 9 && h < 13 },
  { key: 'afternoon', labelAr: 'بعد الظهر (١ إلى ٦ م)', match: (h: number) => h >= 13 && h < 18 },
  { key: 'evening', labelAr: 'المساء والليل (٦ م إلى ٤ ص)', match: (h: number) => h >= 18 || h < 4 },
];

@Injectable()
export class FocusSessionsService {
  constructor(
    @InjectRepository(WorkspaceEntity)
    private readonly workspaceRepo: Repository<WorkspaceEntity>,
    @InjectRepository(FocusSessionEntity)
    private readonly sessionRepo: Repository<FocusSessionEntity>,
    @InjectRepository(TaskEntity)
    private readonly taskRepo: Repository<TaskEntity>,
    @InjectRepository(GoalEntity)
    private readonly goalRepo: Repository<GoalEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async start(
    workspaceId: string,
    dto: StartFocusSessionDto,
  ): Promise<FocusSessionDto> {
    const now = new Date();

    return this.dataSource.transaction(async (manager) => {
      const sessionRepo = manager.getRepository(FocusSessionEntity);
      const taskRepo = manager.getRepository(TaskEntity);
      const goalRepo = manager.getRepository(GoalEntity);

      const openSessions = await sessionRepo.find({
        where: {
          workspaceId,
          status: In([FocusSessionStatus.ACTIVE, FocusSessionStatus.PAUSED]),
        },
      });
      for (const existing of openSessions) {
        await finalizeFocusSession(manager, existing, now, {
          status: FocusSessionStatus.ENDED_EARLY,
        });
      }

      let attachedTask: TaskEntity | null = null;
      if (!dto.freeSession) {
        if (dto.taskId) {
          attachedTask = await taskRepo.findOne({
            where: { id: dto.taskId, workspaceId },
          });
        } else {
          attachedTask = await taskRepo.findOne({
            where: { workspaceId, bucket: TaskBucket.NOW },
          });
        }
      }

      const goal = attachedTask?.goalId
        ? await goalRepo.findOne({
            where: { id: attachedTask.goalId, workspaceId },
          })
        : null;

      let targetEndAt: Date | null = null;
      let anchorLabel: string | null = null;
      let plannedSeconds: number | null;

      if (dto.mode === FocusSessionMode.OPEN) {
        plannedSeconds = null;
      } else if (dto.targetEndAt && dto.mode === FocusSessionMode.TIMED) {
        const parsedTarget = new Date(dto.targetEndAt);
        const secondsAhead = Math.floor(
          (parsedTarget.getTime() - now.getTime()) / 1000,
        );
        if (
          Number.isNaN(parsedTarget.getTime()) ||
          secondsAhead < 60 ||
          secondsAhead > MAX_PRAYER_ANCHOR_SECONDS
        ) {
          throw new BadRequestException(
            'وقت النهاية المحدد يجب أن يكون بعد دقيقة واحدة على الأقل وحتى ١٢ ساعة قادمة.',
          );
        }
        targetEndAt = parsedTarget;
        anchorLabel = dto.anchorLabel?.trim() || null;
        plannedSeconds = secondsAhead;
      } else {
        plannedSeconds =
          dto.plannedSeconds ??
          (dto.mode === FocusSessionMode.SPARK ? 120 : 1500);
      }

      const created = await sessionRepo.save(
        sessionRepo.create({
          workspaceId,
          taskId: attachedTask?.id ?? null,
          goalId: goal?.id ?? null,
          mode: dto.mode,
          status: FocusSessionStatus.ACTIVE,
          plannedSeconds,
          actualSeconds: 0,
          totalPausedSeconds: 0,
          startedAt: now,
          pausedAt: null,
          endedAt: null,
          targetEndAt,
          anchorLabel,
        }),
      );

      if (attachedTask) {
        attachedTask.lastTouchedAt = now;
        await taskRepo.save(attachedTask);
      }

      return toFocusSessionDto(created, now, {
        taskTitle: attachedTask?.title ?? null,
        goalTitle: goal?.title ?? null,
      });
    });
  }

  async pause(workspaceId: string, sessionId: string): Promise<FocusSessionDto> {
    const session = await this.sessionRepo.findOne({
      where: { id: sessionId, workspaceId },
    });
    if (!session) throw new NotFoundException('Focus session not found');
    if (session.status !== FocusSessionStatus.ACTIVE) {
      return this.hydrateOne(workspaceId, session, new Date());
    }

    const now = new Date();
    session.status = FocusSessionStatus.PAUSED;
    session.pausedAt = now;
    const saved = await this.sessionRepo.save(session);
    return this.hydrateOne(workspaceId, saved, now);
  }

  async resume(workspaceId: string, sessionId: string): Promise<FocusSessionDto> {
    const session = await this.sessionRepo.findOne({
      where: { id: sessionId, workspaceId },
    });
    if (!session) throw new NotFoundException('Focus session not found');
    if (session.status !== FocusSessionStatus.PAUSED) {
      return this.hydrateOne(workspaceId, session, new Date());
    }

    const now = new Date();
    if (session.pausedAt) {
      const pausedSec = Math.max(
        0,
        Math.floor((now.getTime() - session.pausedAt.getTime()) / 1000),
      );
      session.totalPausedSeconds += pausedSec;
    }
    session.status = FocusSessionStatus.ACTIVE;
    session.pausedAt = null;
    const saved = await this.sessionRepo.save(session);
    return this.hydrateOne(workspaceId, saved, now);
  }

  async extend(
    workspaceId: string,
    sessionId: string,
    dto: ExtendFocusSessionDto,
  ): Promise<FocusSessionDto> {
    const session = await this.sessionRepo.findOne({
      where: { id: sessionId, workspaceId },
    });
    if (!session) throw new NotFoundException('Focus session not found');
    if (
      session.status === FocusSessionStatus.COMPLETED ||
      session.status === FocusSessionStatus.ENDED_EARLY
    ) {
      throw new BadRequestException('Cannot extend an ended focus session');
    }

    const now = new Date();
    if (session.status === FocusSessionStatus.PAUSED && session.pausedAt) {
      session.totalPausedSeconds += Math.max(
        0,
        Math.floor((now.getTime() - session.pausedAt.getTime()) / 1000),
      );
      session.pausedAt = null;
    }

    if (dto.switchToOpen) {
      session.mode = FocusSessionMode.OPEN;
      session.plannedSeconds = null;
      session.targetEndAt = null;
      session.anchorLabel = null;
    } else {
      const elapsed = computeElapsedFocusSeconds(
        { ...session, status: FocusSessionStatus.ACTIVE } as FocusSessionEntity,
        now,
      );
      const currentRemaining = session.targetEndAt
        ? Math.max(0, Math.floor((session.targetEndAt.getTime() - now.getTime()) / 1000))
        : Math.max(0, (session.plannedSeconds ?? 0) - elapsed);
      const deltaSeconds = dto.addSeconds ?? 900;
      const newRemaining = Math.max(60, currentRemaining + deltaSeconds);

      session.mode = FocusSessionMode.TIMED;
      session.plannedSeconds = Math.min(
        MAX_PRAYER_ANCHOR_SECONDS,
        elapsed + newRemaining,
      );
      session.targetEndAt = null;
      session.anchorLabel = null;
    }
    session.status = FocusSessionStatus.ACTIVE;
    const saved = await this.sessionRepo.save(session);
    return this.hydrateOne(workspaceId, saved, now);
  }

  async finish(
    workspaceId: string,
    sessionId: string,
    dto: FinishFocusSessionDto,
  ): Promise<FocusSessionDto> {
    const now = new Date();

    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(FocusSessionEntity);
      const session = await repo.findOne({ where: { id: sessionId, workspaceId } });
      if (!session) throw new NotFoundException('Focus session not found');

      const snapshot = { ...session } as FocusSessionEntity;
      const saved = await finalizeFocusSession(manager, session, now, {
        status: dto.status,
        overrideMinutes: dto.overrideMinutes,
      });

      if (!saved) {
        return {
          ...toFocusSessionDto(snapshot, now),
          status: FocusSessionStatus.ENDED_EARLY,
          actualSeconds: 0,
          endedAt: now.toISOString(),
        };
      }

      return this.hydrateOne(workspaceId, saved, now);
    });
  }

  async getStats(workspaceId: string, timezone: string): Promise<FocusStatsDto> {
    const ws = await this.workspaceRepo.findOne({ where: { id: workspaceId } });
    const startHour = ws?.logicalDayStartHour ?? LOGICAL_DAY_START_HOUR;

    const now = new Date();
    const todayStart = getLogicalDayStart(now, timezone, startHour);

    const dayStarts: Date[] = [];
    for (let i = 6; i >= 0; i--) {
      const probe = new Date(todayStart.getTime() - i * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000);
      dayStarts.push(getLogicalDayStart(probe, timezone, startHour));
    }
    const weekStart = dayStarts[0];

    const [activeRow, finishedRows] = await Promise.all([
      this.sessionRepo.findOne({
        where: {
          workspaceId,
          status: In([FocusSessionStatus.ACTIVE, FocusSessionStatus.PAUSED]),
        },
        order: { startedAt: 'DESC' },
      }),
      this.sessionRepo.find({
        where: {
          workspaceId,
          status: In([FocusSessionStatus.COMPLETED, FocusSessionStatus.ENDED_EARLY]),
          startedAt: MoreThanOrEqual(weekStart),
        },
        order: { startedAt: 'DESC' },
      }),
    ]);

    const allRows = activeRow ? [activeRow, ...finishedRows] : finishedRows;
    const taskIds = [...new Set(allRows.map((r) => r.taskId).filter((x): x is string => Boolean(x)))];
    const goalIds = [...new Set(allRows.map((r) => r.goalId).filter((x): x is string => Boolean(x)))];

    const [tasks, goals] = await Promise.all([
      taskIds.length > 0
        ? this.taskRepo.find({ where: { workspaceId, id: In(taskIds) } })
        : Promise.resolve([]),
      goalIds.length > 0
        ? this.goalRepo.find({ where: { workspaceId, id: In(goalIds) } })
        : Promise.resolve([]),
    ]);

    const taskTitleById = new Map(tasks.map((t) => [t.id, t.title]));
    const goalTitleById = new Map(goals.map((g) => [g.id, g.title]));

    const buckets: DailyFocusBucketDto[] = dayStarts.map((start, idx) => ({
      dateKey: start.toISOString().slice(0, 10),
      labelAr:
        idx === dayStarts.length - 1
          ? 'اليوم'
          : new Intl.DateTimeFormat('ar-EG', {
              weekday: 'short',
              timeZone: timezone,
            }).format(new Date(start.getTime() + 6 * 60 * 60 * 1000)),
      minutes: 0,
      sessionsCount: 0,
    }));

    const bucketRawSeconds = new Array<number>(buckets.length).fill(0);
    const goalTotals = new Map<string, { goalId: string | null; goalTitle: string; seconds: number; sessionsCount: number }>();
    const windowSeconds = new Map<string, number>();

    for (const s of finishedRows) {
      let bucketIdx = -1;
      for (let i = dayStarts.length - 1; i >= 0; i--) {
        if (s.startedAt.getTime() >= dayStarts[i].getTime()) {
          bucketIdx = i;
          break;
        }
      }
      if (bucketIdx >= 0) {
        bucketRawSeconds[bucketIdx] += s.actualSeconds;
        buckets[bucketIdx].sessionsCount += 1;
      }

      const gKey = s.goalId ?? 'free';
      const existingGoal = goalTotals.get(gKey) ?? {
        goalId: s.goalId,
        goalTitle: s.goalId ? goalTitleById.get(s.goalId) ?? 'هدف منجز' : 'تركيز حر (بدون هدف)',
        seconds: 0,
        sessionsCount: 0,
      };
      existingGoal.seconds += s.actualSeconds;
      existingGoal.sessionsCount += 1;
      goalTotals.set(gKey, existingGoal);

      const localHour = getLocalHour(s.startedAt, timezone);
      const win = HOUR_WINDOWS.find((w) => w.match(localHour));
      if (win) {
        windowSeconds.set(win.key, (windowSeconds.get(win.key) ?? 0) + s.actualSeconds);
      }
    }

    for (let i = 0; i < buckets.length; i++) {
      buckets[i].minutes = Math.round(bucketRawSeconds[i] / 60);
    }

    const todayBucket = buckets[buckets.length - 1];
    const activeDaysLast7 = buckets.filter((b) => b.minutes > 0).length;

    let peakWindowKey: string | null = null;
    let peakWindowLabelAr: string | null = null;
    let peakSec = 0;
    for (const [key, sec] of windowSeconds.entries()) {
      if (sec > peakSec) {
        peakSec = sec;
        peakWindowKey = key;
        peakWindowLabelAr = HOUR_WINDOWS.find((w) => w.key === key)?.labelAr ?? null;
      }
    }

    const currentHour = getLocalHour(now, timezone);
    const currentWin = HOUR_WINDOWS.find((w) => w.match(currentHour));
    const isCurrentlyPeakWindow =
      finishedRows.length >= 3 &&
      Boolean(peakWindowKey && currentWin && peakWindowKey === currentWin.key);

    const byGoal: GoalFocusBreakdownDto[] = [...goalTotals.values()]
      .sort((a, b) => b.seconds - a.seconds)
      .map((g) => ({
        goalId: g.goalId,
        goalTitle: g.goalTitle,
        minutes: Math.max(1, Math.round(g.seconds / 60)),
        sessionsCount: g.sessionsCount,
      }));

    return {
      activeSession: activeRow
        ? toFocusSessionDto(activeRow, now, {
            taskTitle: activeRow.taskId ? taskTitleById.get(activeRow.taskId) ?? null : null,
            goalTitle: activeRow.goalId ? goalTitleById.get(activeRow.goalId) ?? null : null,
          })
        : null,
      todayMinutes: todayBucket.minutes,
      todaySessionsCount: todayBucket.sessionsCount,
      activeDaysLast7,
      peakWindowLabelAr,
      isCurrentlyPeakWindow,
      last7Days: buckets,
      byGoal,
      recentSessions: finishedRows.slice(0, 8).map((s) =>
        toFocusSessionDto(s, now, {
          taskTitle: s.taskId ? taskTitleById.get(s.taskId) ?? null : null,
          goalTitle: s.goalId ? goalTitleById.get(s.goalId) ?? null : null,
        }),
      ),
    };
  }

  private async hydrateOne(
    workspaceId: string,
    session: FocusSessionEntity,
    now: Date,
  ): Promise<FocusSessionDto> {
    const [task, goal] = await Promise.all([
      session.taskId
        ? this.taskRepo.findOne({ where: { id: session.taskId, workspaceId } })
        : Promise.resolve(null),
      session.goalId
        ? this.goalRepo.findOne({ where: { id: session.goalId, workspaceId } })
        : Promise.resolve(null),
    ]);
    return toFocusSessionDto(session, now, {
      taskTitle: task?.title ?? null,
      goalTitle: goal?.title ?? null,
    });
  }
}
