import { GoalHorizon, GoalStatus, RecurrenceCadence } from '@adhd-sec-brain/shared';
import {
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
} from 'class-validator';

export class CreateGoalDto {
  @IsString()
  @MinLength(1)
  @MaxLength(180)
  title!: string;

  @IsEnum(GoalHorizon)
  horizon!: GoalHorizon;

  @IsOptional()
  @IsDateString()
  targetAt?: string | null;
}

export class UpdateGoalDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(180)
  title?: string;

  @IsOptional()
  @IsEnum(GoalHorizon)
  horizon?: GoalHorizon;

  @IsOptional()
  @IsEnum(GoalStatus)
  status?: GoalStatus;

  @IsOptional()
  @IsDateString()
  targetAt?: string | null;

  @IsOptional()
  @IsUUID()
  swapWithGoalId?: string;
}

export class CreateRecurringStepDto {
  @IsString()
  @MinLength(1)
  @MaxLength(240)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  entryStep?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(120)
  estimatedMinutes?: number;

  @IsOptional()
  @IsEnum(RecurrenceCadence)
  cadence?: RecurrenceCadence;
}

export class UpdateRecurringStepDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(240)
  title?: string;

  @IsOptional()
  @IsEnum(RecurrenceCadence)
  cadence?: RecurrenceCadence;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
