import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  GoalEntity,
  GoalRecurringStepEntity,
  TaskEntity,
} from '../../database/entities/index';
import { AiModule } from '../ai/ai.module';
import { GoalsController } from './goals.controller';
import { GoalsService } from './goals.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([GoalEntity, GoalRecurringStepEntity, TaskEntity]),
    AiModule,
  ],
  controllers: [GoalsController],
  providers: [GoalsService],
  exports: [GoalsService],
})
export class GoalsModule {}
