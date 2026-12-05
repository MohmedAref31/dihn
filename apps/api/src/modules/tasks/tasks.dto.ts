import { TaskBucket } from '@adhd-sec-brain/shared';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class UpdateTaskDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(240)
  title?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  entryStep?: string;

  @IsOptional()
  @IsEnum(TaskBucket)
  bucket?: TaskBucket;

  @IsOptional()
  @IsUUID()
  goalId?: string | null;

  @IsOptional()
  @IsDateString()
  dueAt?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @IsOptional()
  @IsUUID()
  swapWithTaskId?: string;
}

export class ToggleMicroStepDto {
  @IsBoolean()
  isDone!: boolean;
}
