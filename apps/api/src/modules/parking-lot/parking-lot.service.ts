import { TaskBucket, TaskDto, ParkedCaptureDto, UnblockSchema } from '@adhd-sec-brain/shared';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  toParkedCaptureDto,
  toTaskDto,
} from '../../common/mappers/domain-mappers';
import { resolveNextFocusBucket } from '../../common/utils/focus-cap.util';
import {
  fetchSafePageTitle,
  normalizeHttpUrl,
} from '../../common/utils/url-meta.util';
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
    const rawTitle = dto.title?.trim() ?? '';
    const rawUrl = dto.url?.trim() ?? '';
    if (!rawTitle && !rawUrl) {
      throw new BadRequestException('Title or URL is required');
    }

    let normalizedUrl: string | null = null;
    if (rawUrl) {
      normalizedUrl = normalizeHttpUrl(rawUrl);
      if (!normalizedUrl) {
        throw new BadRequestException('Invalid HTTP/HTTPS URL');
      }
    } else if (rawTitle) {
      normalizedUrl = normalizeHttpUrl(rawTitle);
    }

    let finalTitle = rawTitle;
    if (
      normalizedUrl &&
      (!finalTitle || normalizeHttpUrl(finalTitle) === normalizedUrl)
    ) {
      finalTitle = await fetchSafePageTitle(normalizedUrl);
    }

    const saved = await this.parkedRepo.save(
      this.parkedRepo.create({
        workspaceId,
        title: finalTitle.slice(0, 240),
        url: normalizedUrl,
        promotedTaskId: null,
      }),
    );
    return toParkedCaptureDto(saved);
  }

  async fetchMeta(rawUrl: string): Promise<{ url: string; title: string }> {
    const url = normalizeHttpUrl(rawUrl ?? '');
    if (!url) {
      throw new BadRequestException('Invalid HTTP/HTTPS URL');
    }
    const title = await fetchSafePageTitle(url);
    return { url, title };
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
        { workspaceId, fallbackInput: { taskTitle: capture.title } },
      );
      entryStep = unblock.data.entryStep;
      estimatedMinutes = unblock.data.estimatedMinutes ?? 5;
    }

    return this.dataSource.transaction(async (manager) => {
      const parkedRepo = manager.getRepository(ParkedCaptureEntity);
      const taskRepo = manager.getRepository(TaskEntity);
      const bucket = await resolveNextFocusBucket(manager, workspaceId);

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
