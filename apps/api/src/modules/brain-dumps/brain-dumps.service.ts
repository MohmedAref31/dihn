import {
  BrainDumpHistoryItemDto,
  BrainDumpResultDto,
  BrainDumpSource,
  BrainDumpTriageSchema,
  CoachingTone,
  FOCUS_CAP_TOTAL,
  GoalStatus,
  MemoryNoteKind,
  SPOTLIGHT_GOALS_CAP,
  TaskBucket,
  TaskEnergyCost,
} from '@adhd-sec-brain/shared';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import {
  toBrainDumpHistoryItemDto,
  toGoalDto,
  toMemoryNoteDto,
  toTaskDto,
} from '../../common/mappers/domain-mappers';
import { computeCheckpointAt } from '../../common/utils/logical-day.util';
import {
  BrainDumpEntity,
  GoalEntity,
  ParkedCaptureEntity,
  TaskEntity,
  WorkspaceEntity,
} from '../../database/entities/index';
import { AiPrompts } from '../ai/ai-prompts';
import { AiRouterService } from '../ai/ai-router.service';
import { CreateBrainDumpDto, TranscribeVoiceDto } from './brain-dumps.dto';

@Injectable()
export class BrainDumpsService {
  constructor(
    @InjectRepository(WorkspaceEntity)
    private readonly workspaceRepo: Repository<WorkspaceEntity>,
    @InjectRepository(BrainDumpEntity)
    private readonly brainDumpRepo: Repository<BrainDumpEntity>,
    @InjectRepository(GoalEntity)
    private readonly goalRepo: Repository<GoalEntity>,
    @InjectRepository(TaskEntity)
    private readonly taskRepo: Repository<TaskEntity>,
    private readonly aiRouter: AiRouterService,
    private readonly dataSource: DataSource,
  ) {}

  async listRecent(workspaceId: string): Promise<BrainDumpHistoryItemDto[]> {
    const rows = await this.brainDumpRepo.find({
      where: { workspaceId },
      order: { createdAt: 'DESC' },
      take: 30,
    });
    return rows.map(toBrainDumpHistoryItemDto);
  }

  async transcribeVoice(
    workspaceId: string,
    dto: TranscribeVoiceDto,
  ): Promise<{ transcript: string }> {
    const cleanMime = dto.mimeType.split(';')[0]?.trim() || 'audio/webm';
    const result = await this.aiRouter.transcribeAudio(
      dto.audioBase64,
      cleanMime,
      workspaceId,
    );
    return { transcript: result.data.transcript };
  }

  async create(
    workspaceId: string,
    dto: CreateBrainDumpDto,
  ): Promise<BrainDumpResultDto> {
    const [ws, activeGoals, currentFocusCount] = await Promise.all([
      this.workspaceRepo.findOne({ where: { id: workspaceId } }),
      this.goalRepo.find({
        where: { workspaceId, status: GoalStatus.SPOTLIGHT },
        order: { createdAt: 'ASC' },
      }),
      this.taskRepo.count({
        where: { workspaceId, bucket: In([TaskBucket.NOW, TaskBucket.TODAY]) },
      }),
    ]);

    const coachingTone = ws?.coachingTone ?? CoachingTone.WARM;
    const maxTodayCap = ws?.maxTodayCap ?? FOCUS_CAP_TOTAL;
    const maxSpotlightGoals = ws?.maxSpotlightGoals ?? SPOTLIGHT_GOALS_CAP;

    const aiResult = await this.aiRouter.completeStructured(
      AiPrompts.triage(
        dto.rawText,
        activeGoals.map((g) => g.title),
        currentFocusCount,
        maxTodayCap,
        coachingTone,
      ),
      BrainDumpTriageSchema,
      {
        workspaceId,
        fallbackInput: {
          rawText: dto.rawText,
          activeGoalTitles: activeGoals.map((g) => g.title),
          coachingTone,
        },
      },
    );

    return this.dataSource.transaction(async (manager) => {
      const dumpRepo = manager.getRepository(BrainDumpEntity);
      const goalRepo = manager.getRepository(GoalEntity);
      const taskRepo = manager.getRepository(TaskEntity);
      const parkedRepo = manager.getRepository(ParkedCaptureEntity);

      const dump = await dumpRepo.save(
        dumpRepo.create({
          workspaceId,
          rawText: dto.rawText.trim(),
          source: dto.source ?? BrainDumpSource.TEXT,
          aiSummary: aiResult.data.summary,
          providerUsed: aiResult.providerUsed,
        }),
      );

      let spotlightCount = await goalRepo.count({
        where: { workspaceId, status: GoalStatus.SPOTLIGHT },
      });

      const goalByTitle = new Map<string, GoalEntity>();
      for (const g of activeGoals) {
        goalByTitle.set(g.title.trim().toLowerCase(), g);
      }

      const createdGoals: GoalEntity[] = [];
      let pausedGoalsCount = 0;

      for (const g of aiResult.data.newGoals) {
        const key = g.title.trim().toLowerCase();
        if (goalByTitle.has(key)) continue;

        const targetAt = g.targetAt ? new Date(g.targetAt) : null;
        const status =
          spotlightCount >= maxSpotlightGoals
            ? GoalStatus.PAUSED
            : GoalStatus.SPOTLIGHT;
        if (status === GoalStatus.SPOTLIGHT) spotlightCount += 1;
        else pausedGoalsCount += 1;

        const savedGoal = await goalRepo.save(
          goalRepo.create({
            workspaceId,
            title: g.title.trim(),
            horizon: g.horizon,
            status,
            targetAt,
            checkpointAt: computeCheckpointAt(targetAt),
            completedStepsCount: 0,
          }),
        );
        goalByTitle.set(key, savedGoal);
        createdGoals.push(savedGoal);
      }

      let hasNow = await taskRepo.exist({
        where: { workspaceId, bucket: TaskBucket.NOW },
      });
      let activeFocusCount = await taskRepo.count({
        where: { workspaceId, bucket: In([TaskBucket.NOW, TaskBucket.TODAY]) },
      });

      const createdTasks: TaskEntity[] = [];
      let overflowedToLaterCount = 0;

      for (let i = 0; i < aiResult.data.tasks.length; i++) {
        const item = aiResult.data.tasks[i];
        let bucket: TaskBucket = TaskBucket.LATER;

        if (item.suggestedBucket === 'TODAY') {
          if (!hasNow) {
            bucket = TaskBucket.NOW;
            hasNow = true;
            activeFocusCount += 1;
          } else if (activeFocusCount < maxTodayCap) {
            bucket = TaskBucket.TODAY;
            activeFocusCount += 1;
          } else {
            bucket = TaskBucket.LATER;
            overflowedToLaterCount += 1;
          }
        }

        const matchedGoal = item.matchedGoalTitle
          ? goalByTitle.get(item.matchedGoalTitle.trim().toLowerCase()) ?? null
          : null;

        const dueAt = item.dueAt ? new Date(item.dueAt) : null;
        const savedTask = await taskRepo.save(
          taskRepo.create({
            workspaceId,
            goalId: matchedGoal?.id ?? null,
            brainDumpId: dump.id,
            title: item.title.trim(),
            bucket,
            entryStep: item.entryStep.trim(),
            estimatedMinutes: item.estimatedMinutes,
            energyCost: item.energyCost ?? TaskEnergyCost.MEDIUM,
            dueAt,
            checkpointAt: computeCheckpointAt(dueAt),
            sortOrder: i,
            lastTouchedAt: new Date(),
          }),
        );
        createdTasks.push(savedTask);
      }

      const createdParked: ParkedCaptureEntity[] = [];
      for (const p of aiResult.data.parkedCaptures) {
        const matchedGoal = p.matchedGoalTitle
          ? goalByTitle.get(p.matchedGoalTitle.trim().toLowerCase()) ?? null
          : null;
        const urlMatch = p.title.match(/https?:\/\/[^\s]+/i)?.[0] ?? null;

        const savedCapture = await parkedRepo.save(
          parkedRepo.create({
            workspaceId,
            brainDumpId: dump.id,
            title: p.title.trim(),
            body: p.body?.trim() ? p.body.trim().slice(0, 4000) : null,
            url: urlMatch,
            kind: p.kind ?? (urlMatch ? MemoryNoteKind.LINK : MemoryNoteKind.IDEA),
            tags: Array.isArray(p.tags) ? p.tags.slice(0, 5) : [],
            goalId: matchedGoal?.id ?? null,
            linkedTaskId: null,
            promotedTaskId: null,
          }),
        );
        createdParked.push(savedCapture);
      }

      const goalTitleById = new Map<string, string>();
      for (const g of goalByTitle.values()) {
        goalTitleById.set(g.id, g.title);
      }

      return {
        dumpId: dump.id,
        summary: dump.aiSummary,
        providerUsed: dump.providerUsed,
        createdTasks: createdTasks.map((t) =>
          toTaskDto(t, {
            goalTitle: t.goalId ? goalTitleById.get(t.goalId) ?? null : null,
            wrapUpSteps: [],
          }),
        ),
        createdParkedCaptures: createdParked.map((n) =>
          toMemoryNoteDto(n, {
            goalTitle: n.goalId ? goalTitleById.get(n.goalId) ?? null : null,
          }),
        ),
        createdGoals: createdGoals.map((g) => toGoalDto(g, 0)),
        overflowedToLaterCount,
        pausedGoalsCount,
      };
    });
  }
}
