import { MorningEnergy } from '@adhd-sec-brain/shared';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class UpsertNightBriefDto {
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsUUID()
  taskId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  firstMoveTitle?: string;

  @IsEnum(MorningEnergy)
  morningEnergy!: MorningEnergy;
}
