import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  BrainDumpEntity,
  GoalEntity,
  ParkedCaptureEntity,
  TaskEntity,
  WorkspaceEntity,
} from '../../database/entities/index';
import { AiModule } from '../ai/ai.module';
import { BrainDumpsController } from './brain-dumps.controller';
import { BrainDumpsService } from './brain-dumps.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      WorkspaceEntity,
      BrainDumpEntity,
      GoalEntity,
      TaskEntity,
      ParkedCaptureEntity,
    ]),
    AiModule,
  ],
  controllers: [BrainDumpsController],
  providers: [BrainDumpsService],
})
export class BrainDumpsModule {}
