import {
  GoalDto,
  GoalNextStepSchema,
  GoalStatus,
  SPOTLIGHT_GOALS_CAP,
  TaskBucket,
  TaskDto,
} from '@adhd-sec-brain/shared';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { toGoalDto, toTaskDto } from '../../common/mappers/domain-mappers';
import { computeCheckpointAt } from '../../common/utils/logical-day.util';
import { GoalEntity, TaskEntity } from '../../database/entities/index';
import { AiPrompts } from '../ai/ai-prompts';
import { AiRouterService } from '../ai/ai-router.service';
import { CreateGoalDto, UpdateGoalDto } from './goals.dto';

@Injectable()
export class GoalsService {
  constructor(
    @InjectRepository(GoalEntity)
    private readonly goalRepo: Repository<GoalEntity>,
    @InjectRepository(TaskEntity)
    private readonly taskRepo: Repository<TaskEntity>,
    private readonly aiRouter: AiRouterService,
    private readonly dataSource: DataSource,
  ) {}

  async create(workspaceId: string, dto: CreateGoalDto): Promise<GoalDto> {
    const spotlightCount = await this.goalRepo.count({
      where: { workspaceId, status: GoalStatus.SPOTLIGHT },
    });

    const targetAt = dto.targetAt ? new Date(dto.targetAt) : null;
    const status =
      spotlightCount >= SPOTLIGHT_GOALS_CAP
        ? GoalStatus.PAUSED
        : GoalStatus.SPOTLIGHT;

    const saved = await this.goalRepo.save(
      this.goalRepo.create({
        workspaceId,
        title: dto.title.trim(),
        horizon: dto.horizon,
        status,
        targetAt,
        checkpointAt: computeCheckpointAt(targetAt),
        completedStepsCount: 0,
      }),
    );

    return toGoalDto(saved, 0);
  }

  async update(
    workspaceId: string,
    goalId: string,
    dto: UpdateGoalDto,
  ): Promise<GoalDto> {
    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(GoalEntity);
      const goal = await repo.findOne({ where: { id: goalId, workspaceId } });
      if (!goal) {
        throw new NotFoundException('Goal not found');
      }

      if (dto.status === GoalStatus.SPOTLIGHT && goal.status !== GoalStatus.SPOTLIGHT) {
        const spotlightCount = await repo.count({
          where: { workspaceId, status: GoalStatus.SPOTLIGHT },
        });
        if (spotlightCount >= SPOTLIGHT_GOALS_CAP) {
          if (!dto.swapWithGoalId) {
            throw new BadRequestException(
              'Spotlight goals cap (3) reached; provide swapWithGoalId',
            );
          }
          const swapTarget = await repo.findOne({
            where: { id: dto.swapWithGoalId, workspaceId, status: GoalStatus.SPOTLIGHT },
          });
          if (!swapTarget) {
            throw new NotFoundException('Target spotlight goal to swap not found');
          }
          swapTarget.status = GoalStatus.PAUSED;
          await repo.save(swapTarget);
        }
      }

      if (dto.title !== undefined) goal.title = dto.title.trim();
      if (dto.horizon !== undefined) goal.horizon = dto.horizon;
      if (dto.status !== undefined) goal.status = dto.status;
      if (dto.targetAt !== undefined) {
        goal.targetAt = dto.targetAt ? new Date(dto.targetAt) : null;
        goal.checkpointAt = computeCheckpointAt(goal.targetAt);
      }

      const saved = await repo.save(goal);
      return toGoalDto(saved);
    });
  }

  async generateNextStep(workspaceId: string, goalId: string): Promise<TaskDto> {
    const goal = await this.goalRepo.findOne({ where: { id: goalId, workspaceId } });
    if (!goal) {
      throw new NotFoundException('Goal not found');
    }

    const recentTasks = await this.taskRepo.find({
      where: { workspaceId, goalId },
      order: { createdAt: 'DESC' },
      take: 5,
    });

    const aiResult = await this.aiRouter.completeStructured(
      AiPrompts.goalNextStep(
        goal.title,
        goal.horizon,
        recentTasks.map((t) => t.title),
      ),
      GoalNextStepSchema,
      {
        fallbackInput: {
          goalTitle: goal.title,
          horizon: goal.horizon,
        },
      },
    );

    const maxSort = await this.taskRepo
      .createQueryBuilder('t')
      .select('COALESCE(MAX(t.sort_order), 0)', 'max')
      .where('t.workspace_id = :workspaceId AND t.bucket = :bucket', {
        workspaceId,
        bucket: TaskBucket.LATER,
      })
      .getRawOne<{ max: string }>();

    const created = await this.taskRepo.save(
      this.taskRepo.create({
        workspaceId,
        goalId: goal.id,
        title: aiResult.data.title,
        bucket: TaskBucket.LATER,
        entryStep: aiResult.data.entryStep,
        estimatedMinutes: aiResult.data.estimatedMinutes,
        sortOrder: Number(maxSort?.max ?? 0) + 1,
        lastTouchedAt: new Date(),
      }),
    );

    return toTaskDto(created, { goalTitle: goal.title, wrapUpSteps: [] });
  }
}
