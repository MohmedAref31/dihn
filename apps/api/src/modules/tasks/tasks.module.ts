import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  FocusSessionEntity,
  GoalEntity,
  ParkedCaptureEntity,
  SavePointEntity,
  TaskEntity,
  TaskMicroStepEntity,
} from '../../database/entities/index';
import { AiModule } from '../ai/ai.module';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      TaskEntity,
      TaskMicroStepEntity,
      GoalEntity,
      ParkedCaptureEntity,
      SavePointEntity,
      FocusSessionEntity,
    ]),
    AiModule,
  ],
  controllers: [TasksController],
  providers: [TasksService],
  exports: [TasksService],
})
export class TasksModule {}
