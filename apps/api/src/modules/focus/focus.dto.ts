import { FocusSessionMode, FocusSessionStatus } from '@adhd-sec-brain/shared';
import {
  IsBoolean,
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

export class DriftedDto {
  @IsOptional()
  @IsString()
  @MaxLength(240)
  distractionText?: string;
}

export class CreateSavePointDto {
  @IsUUID()
  taskId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(500)
  recapText!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(300)
  nextTwoMinStep!: string;
}

export class StartFocusSessionDto {
  @IsOptional()
  @IsUUID()
  taskId?: string;

  @IsOptional()
  @IsBoolean()
  freeSession?: boolean;

  @IsEnum(FocusSessionMode)
  mode!: FocusSessionMode;

  @IsOptional()
  @IsInt()
  @Min(60)
  @Max(14_400)
  plannedSeconds?: number;
}

export class ExtendFocusSessionDto {
  @IsOptional()
  @IsInt()
  @Min(60)
  @Max(7200)
  addSeconds?: number;

  @IsOptional()
  @IsBoolean()
  switchToOpen?: boolean;
}

export class FinishFocusSessionDto {
  @IsOptional()
  @IsEnum(FocusSessionStatus)
  status?: FocusSessionStatus;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(720)
  overrideMinutes?: number;
}
