import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  NightBriefEntity,
  TaskEntity,
  WorkspaceEntity,
} from '../../database/entities/index';
import { NightBriefController } from './night-brief.controller';
import { NightBriefService } from './night-brief.service';

@Module({
  imports: [TypeOrmModule.forFeature([WorkspaceEntity, NightBriefEntity, TaskEntity])],
  controllers: [NightBriefController],
  providers: [NightBriefService],
})
export class NightBriefModule {}
