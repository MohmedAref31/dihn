import { GoalHorizon, GoalStatus } from '@adhd-sec-brain/shared';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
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
