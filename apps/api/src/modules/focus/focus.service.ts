import {
  DriftedResponseDto,
  RefocusSchema,
  SavePointDto,
  TaskBucket,
} from '@adhd-sec-brain/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  toParkedCaptureDto,
  toSavePointDto,
} from '../../common/mappers/domain-mappers';
import {
  ParkedCaptureEntity,
  SavePointEntity,
  TaskEntity,
} from '../../database/entities/index';
import { AiPrompts } from '../ai/ai-prompts';
import { AiRouterService } from '../ai/ai-router.service';
import { CreateSavePointDto, DriftedDto } from './focus.dto';

@Injectable()
export class FocusService {
  constructor(
    @InjectRepository(TaskEntity)
    private readonly taskRepo: Repository<TaskEntity>,
    @InjectRepository(ParkedCaptureEntity)
    private readonly parkedRepo: Repository<ParkedCaptureEntity>,
    @InjectRepository(SavePointEntity)
    private readonly savePointRepo: Repository<SavePointEntity>,
    private readonly aiRouter: AiRouterService,
  ) {}

  async drifted(workspaceId: string, dto: DriftedDto): Promise<DriftedResponseDto> {
    const nowTask = await this.taskRepo.findOne({
      where: { workspaceId, bucket: TaskBucket.NOW },
    });

    const trimmed = dto.distractionText?.trim();
    const savedCapture = trimmed
      ? await this.parkedRepo.save(
          this.parkedRepo.create({
            workspaceId,
            title: trimmed,
            promotedTaskId: null,
          }),
        )
      : null;

    const nowTitle = nowTask?.title ?? 'مهمتك الحالية';
    const aiResult = await this.aiRouter.completeStructured(
      AiPrompts.refocus(nowTitle, trimmed),
      RefocusSchema,
      { workspaceId, fallbackInput: { taskTitle: nowTitle } },
    );

    return {
      refocusMessage: aiResult.data.refocusMessage,
      parkedCapture: savedCapture ? toParkedCaptureDto(savedCapture) : null,
    };
  }

  async createSavePoint(
    workspaceId: string,
    dto: CreateSavePointDto,
  ): Promise<SavePointDto> {
    const task = await this.taskRepo.findOne({
      where: { id: dto.taskId, workspaceId },
    });
    if (!task) {
      throw new NotFoundException('Task not found');
    }

    const saved = await this.savePointRepo.save(
      this.savePointRepo.create({
        workspaceId,
        taskId: task.id,
        recapText: dto.recapText.trim(),
        nextTwoMinStep: dto.nextTwoMinStep.trim(),
      }),
    );

    task.lastTouchedAt = new Date();
    await this.taskRepo.save(task);

    return toSavePointDto(saved, task.title);
  }
}
