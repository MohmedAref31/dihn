import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  BrainDumpEntity,
  FocusSessionEntity,
  GoalEntity,
  GoalRecurringStepEntity,
  NightBriefEntity,
  ParkedCaptureEntity,
  SavePointEntity,
  TaskEntity,
  TaskMicroStepEntity,
  WorkspaceEntity,
} from '../../database/entities/index';
import { AiModule } from '../ai/ai.module';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      WorkspaceEntity,
      TaskEntity,
      TaskMicroStepEntity,
      GoalEntity,
      GoalRecurringStepEntity,
      ParkedCaptureEntity,
      SavePointEntity,
      NightBriefEntity,
      BrainDumpEntity,
      FocusSessionEntity,
    ]),
    AiModule,
  ],
  controllers: [TasksController],
  providers: [TasksService],
  exports: [TasksService],
})
export class TasksModule {}
