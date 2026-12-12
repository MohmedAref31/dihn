import { StaleSweepAction, TaskBucket, TaskEnergyCost } from '@adhd-sec-brain/shared';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class CreateTaskDto {
  @IsString()
  @MinLength(1)
  @MaxLength(240)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  entryStep?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(240)
  estimatedMinutes?: number;

  @IsOptional()
  @IsEnum(TaskEnergyCost)
  energyCost?: TaskEnergyCost;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  goalId?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsDateString()
  dueAt?: string | null;

  @IsOptional()
  @IsEnum(TaskBucket)
  bucket?: TaskBucket;
}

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
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  goalId?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsDateString()
  dueAt?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(240)
  estimatedMinutes?: number;

  @IsOptional()
  @IsEnum(TaskEnergyCost)
  energyCost?: TaskEnergyCost;

  @IsOptional()
  @IsUUID()
  swapWithTaskId?: string;
}

export class SweepStaleTasksDto {
  @IsEnum(StaleSweepAction)
  action!: StaleSweepAction;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  taskIds?: string[];
}

export class ToggleMicroStepDto {
  @IsBoolean()
  isDone!: boolean;
}
