import { LOGICAL_DAY_START_HOUR, NightBriefDto } from '@adhd-sec-brain/shared';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { toNightBriefDto } from '../../common/mappers/domain-mappers';
import { getNextLogicalDateKey } from '../../common/utils/logical-day.util';
import {
  NightBriefEntity,
  TaskEntity,
  WorkspaceEntity,
} from '../../database/entities/index';
import { UpsertNightBriefDto } from './night-brief.dto';

@Injectable()
export class NightBriefService {
  constructor(
    @InjectRepository(WorkspaceEntity)
    private readonly workspaceRepo: Repository<WorkspaceEntity>,
    @InjectRepository(NightBriefEntity)
    private readonly nightBriefRepo: Repository<NightBriefEntity>,
    @InjectRepository(TaskEntity)
    private readonly taskRepo: Repository<TaskEntity>,
  ) {}

  async upsertForTomorrow(
    workspaceId: string,
    timezone: string,
    dto: UpsertNightBriefDto,
  ): Promise<NightBriefDto> {
    const ws = await this.workspaceRepo.findOne({ where: { id: workspaceId } });
    const startHour = ws?.logicalDayStartHour ?? LOGICAL_DAY_START_HOUR;
    const targetLogicalDate = getNextLogicalDateKey(new Date(), timezone, startHour);
    let taskId: string | null = null;
    let firstMoveTitle = dto.firstMoveTitle?.trim() ?? '';

    if (dto.taskId) {
      const task = await this.taskRepo.findOne({
        where: { id: dto.taskId, workspaceId },
      });
      if (!task) {
        throw new NotFoundException('Task not found');
      }
      taskId = task.id;
      firstMoveTitle = firstMoveTitle || task.title;
    } else if (!firstMoveTitle) {
      throw new BadRequestException(
        'Either taskId or firstMoveTitle is required',
      );
    }

    const existing = await this.nightBriefRepo.findOne({
      where: { workspaceId, targetLogicalDate },
    });

    const entity = existing
      ? Object.assign(existing, {
          taskId,
          firstMoveTitle: firstMoveTitle.slice(0, 240),
          morningEnergy: dto.morningEnergy,
          appliedAt: null,
        })
      : this.nightBriefRepo.create({
          workspaceId,
          targetLogicalDate,
          taskId,
          firstMoveTitle: firstMoveTitle.slice(0, 240),
          morningEnergy: dto.morningEnergy,
          appliedAt: null,
        });

    const saved = await this.nightBriefRepo.save(entity);
    return toNightBriefDto(saved);
  }

  async clearTomorrow(
    workspaceId: string,
    timezone: string,
  ): Promise<{ deleted: boolean }> {
    const ws = await this.workspaceRepo.findOne({ where: { id: workspaceId } });
    const startHour = ws?.logicalDayStartHour ?? LOGICAL_DAY_START_HOUR;
    const targetLogicalDate = getNextLogicalDateKey(new Date(), timezone, startHour);
    const result = await this.nightBriefRepo.delete({
      workspaceId,
      targetLogicalDate,
    });
    return { deleted: Boolean(result.affected && result.affected > 0) };
  }
}
