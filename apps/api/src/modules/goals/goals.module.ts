import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  GoalEntity,
  GoalRecurringStepEntity,
  TaskEntity,
  WorkspaceEntity,
} from '../../database/entities/index';
import { AiModule } from '../ai/ai.module';
import { GoalsController } from './goals.controller';
import { GoalsService } from './goals.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      WorkspaceEntity,
      GoalEntity,
      GoalRecurringStepEntity,
      TaskEntity,
    ]),
    AiModule,
  ],
  controllers: [GoalsController],
  providers: [GoalsService],
  exports: [GoalsService],
})
export class GoalsModule {}
