import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  FocusSessionEntity,
  GoalEntity,
  ParkedCaptureEntity,
  SavePointEntity,
  TaskEntity,
} from '../../database/entities/index';
import { AiModule } from '../ai/ai.module';
import { FocusController } from './focus.controller';
import { FocusSessionsService } from './focus-sessions.service';
import { FocusService } from './focus.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      TaskEntity,
      GoalEntity,
      ParkedCaptureEntity,
      SavePointEntity,
      FocusSessionEntity,
    ]),
    AiModule,
  ],
  controllers: [FocusController],
  providers: [FocusService, FocusSessionsService],
})
export class FocusModule {}
