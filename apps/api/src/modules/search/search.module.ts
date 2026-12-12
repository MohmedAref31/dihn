import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  BrainDumpEntity,
  GoalEntity,
  ParkedCaptureEntity,
  SavePointEntity,
  TaskEntity,
} from '../../database/entities/index';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      TaskEntity,
      GoalEntity,
      ParkedCaptureEntity,
      BrainDumpEntity,
      SavePointEntity,
    ]),
  ],
  controllers: [SearchController],
  providers: [SearchService],
})
export class SearchModule {}
