import {
  TaskBucket,
  UnifiedSearchResultDto,
} from '@adhd-sec-brain/shared';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  toBrainDumpHistoryItemDto,
  toGoalDto,
  toMemoryNoteDto,
  toSavePointDto,
  toTaskDto,
} from '../../common/mappers/domain-mappers';
import {
  BrainDumpEntity,
  GoalEntity,
  ParkedCaptureEntity,
  SavePointEntity,
  TaskEntity,
} from '../../database/entities/index';

@Injectable()
export class SearchService {
  constructor(
    @InjectRepository(TaskEntity)
    private readonly taskRepo: Repository<TaskEntity>,
    @InjectRepository(GoalEntity)
    private readonly goalRepo: Repository<GoalEntity>,
    @InjectRepository(ParkedCaptureEntity)
    private readonly parkedRepo: Repository<ParkedCaptureEntity>,
    @InjectRepository(BrainDumpEntity)
    private readonly dumpRepo: Repository<BrainDumpEntity>,
    @InjectRepository(SavePointEntity)
    private readonly savePointRepo: Repository<SavePointEntity>,
  ) {}

  async search(workspaceId: string, rawQuery: string): Promise<UnifiedSearchResultDto> {
    const q = rawQuery.trim().slice(0, 120);
    if (!q) {
      return {
        tasks: [],
        goals: [],
        memoryNotes: [],
        brainDumps: [],
        savePoints: [],
      };
    }

    const pattern = `%${q}%`;

    const [taskRows, goalRows, noteRows, dumpRows, savePointRows] = await Promise.all([
      this.taskRepo
        .createQueryBuilder('t')
        .where('t.workspace_id = :workspaceId', { workspaceId })
        .andWhere('t.bucket != :letGo', { letGo: TaskBucket.LET_GO })
        .andWhere('(t.title ILIKE :pattern OR t.entry_step ILIKE :pattern)', { pattern })
        .orderBy('t.last_touched_at', 'DESC')
        .take(8)
        .getMany(),
      this.goalRepo
        .createQueryBuilder('g')
        .where('g.workspace_id = :workspaceId', { workspaceId })
        .andWhere('g.title ILIKE :pattern', { pattern })
        .orderBy('g.created_at', 'DESC')
        .take(8)
        .getMany(),
      this.parkedRepo
        .createQueryBuilder('p')
        .where('p.workspace_id = :workspaceId', { workspaceId })
        .andWhere('p.archived_at IS NULL')
        .andWhere(
          '(p.title ILIKE :pattern OR COALESCE(p.body, \'\') ILIKE :pattern OR COALESCE(p.url, \'\') ILIKE :pattern OR CAST(p.tags AS text) ILIKE :pattern)',
          { pattern },
        )
        .orderBy('p.is_pinned', 'DESC')
        .addOrderBy('p.created_at', 'DESC')
        .take(8)
        .getMany(),
      this.dumpRepo
        .createQueryBuilder('d')
        .where('d.workspace_id = :workspaceId', { workspaceId })
        .andWhere('(d.raw_text ILIKE :pattern OR d.ai_summary ILIKE :pattern)', {
          pattern,
        })
        .orderBy('d.created_at', 'DESC')
        .take(8)
        .getMany(),
      this.savePointRepo
        .createQueryBuilder('sp')
        .where('sp.workspace_id = :workspaceId', { workspaceId })
        .andWhere(
          '(sp.recap_text ILIKE :pattern OR sp.next_two_min_step ILIKE :pattern)',
          { pattern },
        )
        .orderBy('sp.created_at', 'DESC')
        .take(8)
        .getMany(),
    ]);

    const goalIds = [
      ...new Set(
        [
          ...taskRows.map((t) => t.goalId),
          ...noteRows.map((n) => n.goalId),
        ].filter((id): id is string => Boolean(id)),
      ),
    ];
    const linkedTaskIds = [
      ...new Set(
        [
          ...noteRows.map((n) => n.linkedTaskId ?? n.promotedTaskId),
          ...savePointRows.map((sp) => sp.taskId),
        ].filter((id): id is string => Boolean(id)),
      ),
    ];

    const [extraGoals, extraTasks] = await Promise.all([
      goalIds.length > 0
        ? this.goalRepo.find({ where: { workspaceId, id: In(goalIds) } })
        : Promise.resolve([]),
      linkedTaskIds.length > 0
        ? this.taskRepo.find({ where: { workspaceId, id: In(linkedTaskIds) } })
        : Promise.resolve([]),
    ]);

    const goalTitleById = new Map(extraGoals.map((g) => [g.id, g.title]));
    const taskTitleById = new Map(extraTasks.map((t) => [t.id, t.title]));
    for (const g of goalRows) goalTitleById.set(g.id, g.title);
    for (const t of taskRows) taskTitleById.set(t.id, t.title);

    return {
      tasks: taskRows.map((t) =>
        toTaskDto(t, {
          goalTitle: t.goalId ? goalTitleById.get(t.goalId) ?? null : null,
          wrapUpSteps: [],
        }),
      ),
      goals: goalRows.map((g) => toGoalDto(g)),
      memoryNotes: noteRows.map((n) => {
        const tid = n.linkedTaskId ?? n.promotedTaskId;
        return toMemoryNoteDto(n, {
          goalTitle: n.goalId ? goalTitleById.get(n.goalId) ?? null : null,
          linkedTaskTitle: tid ? taskTitleById.get(tid) ?? null : null,
        });
      }),
      brainDumps: dumpRows.map(toBrainDumpHistoryItemDto),
      savePoints: savePointRows.map((sp) =>
        toSavePointDto(sp, taskTitleById.get(sp.taskId) ?? 'مهمة'),
      ),
    };
  }
}
