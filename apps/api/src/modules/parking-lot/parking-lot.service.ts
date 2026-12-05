import {
  FOCUS_CAP_TOTAL,
  ParkedCaptureDto,
  TaskBucket,
  TaskDto,
  UnblockSchema,
} from '@adhd-sec-brain/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import {
  toParkedCaptureDto,
  toTaskDto,
} from '../../common/mappers/domain-mappers';
import {
  ParkedCaptureEntity,
  TaskEntity,
} from '../../database/entities/index';
import { AiPrompts } from '../ai/ai-prompts';
import { AiRouterService } from '../ai/ai-router.service';
import {
  CreateParkedCaptureDto,
  PromoteParkedCaptureDto,
} from './parking-lot.dto';

@Injectable()
export class ParkingLotService {
  constructor(
    @InjectRepository(ParkedCaptureEntity)
    private readonly parkedRepo: Repository<ParkedCaptureEntity>,
    private readonly aiRouter: AiRouterService,
    private readonly dataSource: DataSource,
  ) {}

  async create(
    workspaceId: string,
    dto: CreateParkedCaptureDto,
  ): Promise<ParkedCaptureDto> {
    const saved = await this.parkedRepo.save(
      this.parkedRepo.create({
        workspaceId,
        title: dto.title.trim(),
        promotedTaskId: null,
      }),
    );
    return toParkedCaptureDto(saved);
  }

  async promote(
    workspaceId: string,
    captureId: string,
    dto: PromoteParkedCaptureDto,
  ): Promise<TaskDto> {
    const capture = await this.parkedRepo.findOne({
      where: { id: captureId, workspaceId },
    });
    if (!capture) {
      throw new NotFoundException('Parked capture not found');
    }

    let entryStep = dto.entryStep?.trim();
    let estimatedMinutes = 5;

    if (!entryStep) {
      const unblock = await this.aiRouter.completeStructured(
        AiPrompts.unblock(capture.title, capture.title),
        UnblockSchema,
        { fallbackInput: { taskTitle: capture.title } },
      );
      entryStep = unblock.data.entryStep;
      estimatedMinutes = unblock.data.estimatedMinutes ?? 5;
    }

    return this.dataSource.transaction(async (manager) => {
      const parkedRepo = manager.getRepository(ParkedCaptureEntity);
      const taskRepo = manager.getRepository(TaskEntity);

      const hasNow = await taskRepo.exist({
        where: { workspaceId, bucket: TaskBucket.NOW },
      });
      const activeFocusCount = await taskRepo.count({
        where: { workspaceId, bucket: In([TaskBucket.NOW, TaskBucket.TODAY]) },
      });

      const bucket = !hasNow
        ? TaskBucket.NOW
        : activeFocusCount < FOCUS_CAP_TOTAL
          ? TaskBucket.TODAY
          : TaskBucket.LATER;

      const createdTask = await taskRepo.save(
        taskRepo.create({
          workspaceId,
          title: capture.title,
          bucket,
          entryStep,
          estimatedMinutes,
          sortOrder: 0,
          lastTouchedAt: new Date(),
        }),
      );

      capture.promotedTaskId = createdTask.id;
      await parkedRepo.save(capture);

      return toTaskDto(createdTask, { wrapUpSteps: [] });
    });
  }

  async remove(workspaceId: string, captureId: string): Promise<{ deleted: true }> {
    const result = await this.parkedRepo.delete({ id: captureId, workspaceId });
    if (!result.affected) {
      throw new NotFoundException('Parked capture not found');
    }
    return { deleted: true };
  }
}
