import {
  EnergyState,
  FocusProfileDto,
  MAX_DEFAULT_FOCUS_MINUTES,
  MAX_FOCUS_CAP,
  MAX_SPOTLIGHT_GOALS_CAP,
  MIN_DEFAULT_FOCUS_MINUTES,
  MIN_FOCUS_CAP,
  MIN_SPOTLIGHT_GOALS_CAP,
} from '@adhd-sec-brain/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { toFocusProfileDto } from '../../common/mappers/domain-mappers';
import { getLogicalDateKey } from '../../common/utils/logical-day.util';
import { WorkspaceEntity } from '../../database/entities/index';
import { UpdateFocusProfileDto } from './workspace.dto';

@Injectable()
export class WorkspaceService {
  constructor(
    @InjectRepository(WorkspaceEntity)
    private readonly workspaceRepo: Repository<WorkspaceEntity>,
  ) {}

  async getWorkspaceOrThrow(workspaceId: string): Promise<WorkspaceEntity> {
    const ws = await this.workspaceRepo.findOne({ where: { id: workspaceId } });
    if (!ws) {
      throw new NotFoundException('Workspace not found');
    }
    return ws;
  }

  async getProfile(workspaceId: string): Promise<FocusProfileDto> {
    const ws = await this.getWorkspaceOrThrow(workspaceId);
    return toFocusProfileDto(ws);
  }

  async updateProfile(
    workspaceId: string,
    timezone: string,
    dto: UpdateFocusProfileDto,
  ): Promise<FocusProfileDto> {
    const ws = await this.getWorkspaceOrThrow(workspaceId);
    const now = new Date();

    if (dto.coachingTone !== undefined) ws.coachingTone = dto.coachingTone;
    if (dto.sensoryTheme !== undefined) ws.sensoryTheme = dto.sensoryTheme;
    if (dto.timerStyle !== undefined) ws.timerStyle = dto.timerStyle;
    if (dto.soundscape !== undefined) ws.soundscape = dto.soundscape;
    if (dto.autoPlayAudioOnFocus !== undefined) {
      ws.autoPlayAudioOnFocus = dto.autoPlayAudioOnFocus;
    }
    if (dto.defaultFocusMinutes !== undefined) {
      ws.defaultFocusMinutes = Math.min(
        MAX_DEFAULT_FOCUS_MINUTES,
        Math.max(MIN_DEFAULT_FOCUS_MINUTES, dto.defaultFocusMinutes),
      );
    }
    if (dto.hyperfocusCheckMinutes !== undefined) {
      ws.hyperfocusCheckMinutes = dto.hyperfocusCheckMinutes;
    }
    if (dto.eveningWindDownHour !== undefined) {
      ws.eveningWindDownHour = dto.eveningWindDownHour;
    }
    if (dto.logicalDayStartHour !== undefined) {
      ws.logicalDayStartHour = dto.logicalDayStartHour;
    }
    if (dto.workweekPreset !== undefined) ws.workweekPreset = dto.workweekPreset;
    if (dto.maxTodayCap !== undefined) {
      ws.maxTodayCap = Math.min(
        MAX_FOCUS_CAP,
        Math.max(MIN_FOCUS_CAP, dto.maxTodayCap),
      );
    }
    if (dto.maxSpotlightGoals !== undefined) {
      ws.maxSpotlightGoals = Math.min(
        MAX_SPOTLIGHT_GOALS_CAP,
        Math.max(MIN_SPOTLIGHT_GOALS_CAP, dto.maxSpotlightGoals),
      );
    }
    if (dto.currentEnergy !== undefined) {
      ws.currentEnergy = dto.currentEnergy;
      ws.currentEnergyLogicalDate = getLogicalDateKey(
        now,
        timezone,
        ws.logicalDayStartHour,
      );
      ws.currentEnergyUpdatedAt = now;
    }
    if (dto.dopamineMenu !== undefined) {
      const cleaned = dto.dopamineMenu
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
        .slice(0, 10);
      if (cleaned.length > 0) {
        ws.dopamineMenu = cleaned;
      }
    }
    if (dto.notificationsEnabled !== undefined) {
      ws.notificationsEnabled = dto.notificationsEnabled;
    }
    if (dto.onboardingCompleted !== undefined) {
      ws.onboardingCompleted = dto.onboardingCompleted;
    }
    if (dto.prayerPresetEnabled !== undefined) {
      ws.prayerPresetEnabled = dto.prayerPresetEnabled;
    }
    if (dto.prayerCityKey !== undefined) {
      ws.prayerCityKey = dto.prayerCityKey;
    }
    if (dto.prayerLat !== undefined) {
      ws.prayerLat = dto.prayerLat;
    }
    if (dto.prayerLng !== undefined) {
      ws.prayerLng = dto.prayerLng;
    }
    if (dto.prayerCalcMethod !== undefined) {
      ws.prayerCalcMethod = dto.prayerCalcMethod;
    }
    if (dto.prayerBufferMinutes !== undefined) {
      ws.prayerBufferMinutes = dto.prayerBufferMinutes;
    }

    const saved = await this.workspaceRepo.save(ws);
    return toFocusProfileDto(saved);
  }

  async setLiveEnergy(
    workspaceId: string,
    timezone: string,
    energy: EnergyState,
  ): Promise<FocusProfileDto> {
    const ws = await this.getWorkspaceOrThrow(workspaceId);
    const now = new Date();
    ws.currentEnergy = energy;
    ws.currentEnergyLogicalDate = getLogicalDateKey(
      now,
      timezone,
      ws.logicalDayStartHour,
    );
    ws.currentEnergyUpdatedAt = now;
    const saved = await this.workspaceRepo.save(ws);
    return toFocusProfileDto(saved);
  }
}
