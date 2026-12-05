import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NightBriefEntity, TaskEntity } from '../../database/entities/index';
import { NightBriefController } from './night-brief.controller';
import { NightBriefService } from './night-brief.service';

@Module({
  imports: [TypeOrmModule.forFeature([NightBriefEntity, TaskEntity])],
  controllers: [NightBriefController],
  providers: [NightBriefService],
  exports: [NightBriefService],
})
export class NightBriefModule {}
