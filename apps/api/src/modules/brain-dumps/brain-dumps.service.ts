import {
  BrainDumpResultDto,
  BrainDumpSource,
  BrainDumpTriageSchema,
  FOCUS_CAP_TOTAL,
  GoalStatus,
  SPOTLIGHT_GOALS_CAP,
  TaskBucket,
} from '@adhd-sec-brain/shared';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import {
  toGoalDto,
  toParkedCaptureDto,
  toTaskDto,
} from '../../common/mappers/domain-mappers';
import { computeCheckpointAt } from '../../common/utils/logical-day.util';
import {
  BrainDumpEntity,
  GoalEntity,
  ParkedCaptureEntity,
  TaskEntity,
} from '../../database/entities/index';
import { AiPrompts } from '../ai/ai-prompts';
import { AiRouterService } from '../ai/ai-router.service';
import { GeminiProvider } from '../ai/providers/gemini.provider';
import { CreateBrainDumpDto, TranscribeVoiceDto } from './brain-dumps.dto';

@Injectable()
export class BrainDumpsService {
  constructor(
    @InjectRepository(GoalEntity)
    private readonly goalRepo: Repository<GoalEntity>,
    @InjectRepository(TaskEntity)
    private readonly taskRepo: Repository<TaskEntity>,
    private readonly aiRouter: AiRouterService,
    private readonly geminiProvider: GeminiProvider,
    private readonly dataSource: DataSource,
  ) {}

  async transcribeVoice(dto: TranscribeVoiceDto): Promise<{ transcript: string }> {
    const cleanMime = dto.mimeType.split(';')[0]?.trim() || 'audio/webm';
    const transcript = await this.geminiProvider.transcribeAudio(
      dto.audioBase64,
      cleanMime,
    );
    return { transcript };
  }

  async create(
    workspaceId: string,
    dto: CreateBrainDumpDto,
  ): Promise<BrainDumpResultDto> {
    const [activeGoals, currentFocusCount] = await Promise.all([
      this.goalRepo.find({
        where: { workspaceId, status: GoalStatus.SPOTLIGHT },
        order: { createdAt: 'ASC' },
      }),
      this.taskRepo.count({
        where: { workspaceId, bucket: In([TaskBucket.NOW, TaskBucket.TODAY]) },
      }),
    ]);

    const aiResult = await this.aiRouter.completeStructured(
      AiPrompts.triage(
        dto.rawText,
        activeGoals.map((g) => g.title),
        currentFocusCount,
      ),
      BrainDumpTriageSchema,
      {
        fallbackInput: {
          rawText: dto.rawText,
          activeGoalTitles: activeGoals.map((g) => g.title),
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
          spotlightCount >= SPOTLIGHT_GOALS_CAP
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
          } else if (activeFocusCount < FOCUS_CAP_TOTAL) {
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
        const savedCapture = await parkedRepo.save(
          parkedRepo.create({
            workspaceId,
            brainDumpId: dump.id,
            title: p.title.trim(),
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
        createdParkedCaptures: createdParked.map(toParkedCaptureDto),
        createdGoals: createdGoals.map((g) => toGoalDto(g, 0)),
        overflowedToLaterCount,
        pausedGoalsCount,
      };
    });
  }
}
