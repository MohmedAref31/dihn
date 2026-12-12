import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  GoalEntity,
  ParkedCaptureEntity,
  TaskEntity,
  WorkspaceEntity,
} from '../../database/entities/index';
import { AiModule } from '../ai/ai.module';
import { ParkingLotController } from './parking-lot.controller';
import { ParkingLotService } from './parking-lot.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      WorkspaceEntity,
      ParkedCaptureEntity,
      GoalEntity,
      TaskEntity,
    ]),
    AiModule,
  ],
  controllers: [ParkingLotController],
  providers: [ParkingLotService],
})
export class ParkingLotModule {}
