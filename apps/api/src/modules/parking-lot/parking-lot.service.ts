import {
  CoachingTone,
  FOCUS_CAP_TOTAL,
  MemoryNoteDto,
  MemoryNoteKind,
  TaskDto,
  TaskEnergyCost,
  UnblockSchema,
} from '@adhd-sec-brain/shared';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  toMemoryNoteDto,
  toTaskDto,
} from '../../common/mappers/domain-mappers';
import { resolveNextFocusBucket } from '../../common/utils/focus-cap.util';
import {
  fetchSafePageTitle,
  normalizeHttpUrl,
} from '../../common/utils/url-meta.util';
import {
  GoalEntity,
  ParkedCaptureEntity,
  TaskEntity,
  WorkspaceEntity,
} from '../../database/entities/index';
import { AiPrompts } from '../ai/ai-prompts';
import { AiRouterService } from '../ai/ai-router.service';
import {
  CreateParkedCaptureDto,
  PromoteParkedCaptureDto,
  UpdateMemoryNoteDto,
} from './parking-lot.dto';

@Injectable()
export class ParkingLotService {
  constructor(
    @InjectRepository(WorkspaceEntity)
    private readonly workspaceRepo: Repository<WorkspaceEntity>,
    @InjectRepository(ParkedCaptureEntity)
    private readonly parkedRepo: Repository<ParkedCaptureEntity>,
    @InjectRepository(GoalEntity)
    private readonly goalRepo: Repository<GoalEntity>,
    @InjectRepository(TaskEntity)
    private readonly taskRepo: Repository<TaskEntity>,
    private readonly aiRouter: AiRouterService,
    private readonly dataSource: DataSource,
  ) {}

  async create(
    workspaceId: string,
    dto: CreateParkedCaptureDto,
  ): Promise<MemoryNoteDto> {
    const rawTitle = dto.title?.trim() ?? '';
    const rawBody = dto.body?.trim() ?? '';
    const rawUrl = dto.url?.trim() ?? '';
    if (!rawTitle && !rawUrl && !rawBody) {
      throw new BadRequestException('Title, body, or URL is required');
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

    let finalTitle = rawTitle || rawBody.split('\n')[0]?.trim() || '';
    if (
      normalizedUrl &&
      (!finalTitle || normalizeHttpUrl(finalTitle) === normalizedUrl)
    ) {
      finalTitle = await fetchSafePageTitle(normalizedUrl);
    }

    let goalTitle: string | null = null;
    if (dto.goalId) {
      const goal = await this.goalRepo.findOne({
        where: { id: dto.goalId, workspaceId },
      });
      if (!goal) throw new NotFoundException('Goal not found');
      goalTitle = goal.title;
    }

    let linkedTaskTitle: string | null = null;
    if (dto.linkedTaskId) {
      const task = await this.taskRepo.findOne({
        where: { id: dto.linkedTaskId, workspaceId },
      });
      if (!task) throw new NotFoundException('Linked task not found');
      linkedTaskTitle = task.title;
    }

    const inferredKind =
      dto.kind ??
      (normalizedUrl
        ? MemoryNoteKind.LINK
        : rawBody
          ? MemoryNoteKind.NOTE
          : MemoryNoteKind.IDEA);

    const cleanedTags = this.normalizeTags(dto.tags, finalTitle, normalizedUrl);

    const saved = await this.parkedRepo.save(
      this.parkedRepo.create({
        workspaceId,
        title: finalTitle.slice(0, 240),
        body: rawBody ? rawBody.slice(0, 4000) : null,
        url: normalizedUrl,
        kind: inferredKind,
        tags: cleanedTags,
        goalId: dto.goalId ?? null,
        linkedTaskId: dto.linkedTaskId ?? null,
        promotedTaskId: null,
        isPinned: Boolean(dto.isPinned),
      }),
    );

    return toMemoryNoteDto(saved, { goalTitle, linkedTaskTitle });
  }

  async update(
    workspaceId: string,
    captureId: string,
    dto: UpdateMemoryNoteDto,
  ): Promise<MemoryNoteDto> {
    const note = await this.parkedRepo.findOne({
      where: { id: captureId, workspaceId },
    });
    if (!note) {
      throw new NotFoundException('Memory note not found');
    }

    if (dto.title !== undefined) note.title = dto.title.trim().slice(0, 240);
    if (dto.body !== undefined) {
      note.body = dto.body?.trim() ? dto.body.trim().slice(0, 4000) : null;
    }
    if (dto.url !== undefined) {
      if (!dto.url?.trim()) {
        note.url = null;
      } else {
        const normalized = normalizeHttpUrl(dto.url.trim());
        if (!normalized) throw new BadRequestException('Invalid HTTP/HTTPS URL');
        note.url = normalized;
      }
    }
    if (dto.kind !== undefined) note.kind = dto.kind;
    if (dto.tags !== undefined) {
      note.tags = this.normalizeTags(dto.tags, note.title, note.url);
    }
    if (dto.isPinned !== undefined) note.isPinned = dto.isPinned;
    if (dto.archived !== undefined) {
      note.archivedAt = dto.archived ? new Date() : null;
    }

    if (dto.goalId !== undefined) {
      if (dto.goalId === null) {
        note.goalId = null;
      } else {
        const goal = await this.goalRepo.findOne({
          where: { id: dto.goalId, workspaceId },
        });
        if (!goal) throw new NotFoundException('Goal not found');
        note.goalId = goal.id;
      }
    }

    if (dto.linkedTaskId !== undefined) {
      if (dto.linkedTaskId === null) {
        note.linkedTaskId = null;
      } else {
        const task = await this.taskRepo.findOne({
          where: { id: dto.linkedTaskId, workspaceId },
        });
        if (!task) throw new NotFoundException('Linked task not found');
        note.linkedTaskId = task.id;
      }
    }

    const saved = await this.parkedRepo.save(note);
    const [goal, linkedTask] = await Promise.all([
      saved.goalId
        ? this.goalRepo.findOne({ where: { id: saved.goalId, workspaceId } })
        : Promise.resolve(null),
      saved.linkedTaskId
        ? this.taskRepo.findOne({ where: { id: saved.linkedTaskId, workspaceId } })
        : Promise.resolve(null),
    ]);

    return toMemoryNoteDto(saved, {
      goalTitle: goal?.title ?? null,
      linkedTaskTitle: linkedTask?.title ?? null,
    });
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
    const [ws, capture] = await Promise.all([
      this.workspaceRepo.findOne({ where: { id: workspaceId } }),
      this.parkedRepo.findOne({ where: { id: captureId, workspaceId } }),
    ]);
    if (!capture) {
      throw new NotFoundException('Memory note not found');
    }

    const coachingTone = ws?.coachingTone ?? CoachingTone.WARM;
    const maxTodayCap = ws?.maxTodayCap ?? FOCUS_CAP_TOTAL;

    let entryStep = dto.entryStep?.trim();
    let estimatedMinutes = 5;

    if (!entryStep) {
      const unblock = await this.aiRouter.completeStructured(
        AiPrompts.unblock(capture.title, capture.title, coachingTone),
        UnblockSchema,
        {
          workspaceId,
          fallbackInput: { taskTitle: capture.title, coachingTone },
        },
      );
      entryStep = unblock.data.entryStep;
      estimatedMinutes = unblock.data.estimatedMinutes ?? 5;
    }

    return this.dataSource.transaction(async (manager) => {
      const parkedRepo = manager.getRepository(ParkedCaptureEntity);
      const taskRepo = manager.getRepository(TaskEntity);
      const goalRepo = manager.getRepository(GoalEntity);
      const bucket = await resolveNextFocusBucket(manager, workspaceId, maxTodayCap);

      const createdTask = await taskRepo.save(
        taskRepo.create({
          workspaceId,
          goalId: capture.goalId ?? null,
          title: capture.title,
          bucket,
          entryStep,
          estimatedMinutes,
          energyCost: dto.energyCost ?? TaskEnergyCost.MEDIUM,
          sortOrder: 0,
          lastTouchedAt: new Date(),
        }),
      );

      // Preserve the Memory Note alive and link it directly as live Task context
      capture.promotedTaskId = createdTask.id;
      capture.linkedTaskId = createdTask.id;
      const updatedCapture = await parkedRepo.save(capture);

      const goal = createdTask.goalId
        ? await goalRepo.findOne({ where: { id: createdTask.goalId, workspaceId } })
        : null;

      return toTaskDto(createdTask, {
        goalTitle: goal?.title ?? null,
        wrapUpSteps: [],
        linkedNotes: [updatedCapture],
      });
    });
  }

  async remove(workspaceId: string, captureId: string): Promise<{ deleted: true }> {
    const result = await this.parkedRepo.delete({ id: captureId, workspaceId });
    if (!result.affected) {
      throw new NotFoundException('Memory note not found');
    }
    return { deleted: true };
  }

  private normalizeTags(
    rawTags: string[] | undefined,
    title: string,
    url: string | null,
  ): string[] {
    if (rawTags && rawTags.length > 0) {
      return [
        ...new Set(
          rawTags
            .map((t) => t.trim().replace(/^#/, '').slice(0, 40))
            .filter(Boolean),
        ),
      ].slice(0, 8);
    }
    const hashtags = title.match(/#[\p{L}\p{N}_-]+/gu) ?? [];
    const extracted = hashtags
      .map((h) => h.replace(/^#/, '').slice(0, 30))
      .filter(Boolean);
    if (extracted.length === 0 && url) {
      return ['رابط'];
    }
    return [...new Set(extracted)].slice(0, 5);
  }
}
