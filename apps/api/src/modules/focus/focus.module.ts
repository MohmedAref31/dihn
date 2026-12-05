import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  ParkedCaptureEntity,
  SavePointEntity,
  TaskEntity,
} from '../../database/entities/index';
import { AiModule } from '../ai/ai.module';
import { FocusController } from './focus.controller';
import { FocusService } from './focus.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([TaskEntity, ParkedCaptureEntity, SavePointEntity]),
    AiModule,
  ],
  controllers: [FocusController],
  providers: [FocusService],
})
export class FocusModule {}
