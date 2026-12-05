import { BrainDumpSource } from '@adhd-sec-brain/shared';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateBrainDumpDto {
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  rawText!: string;

  @IsOptional()
  @IsEnum(BrainDumpSource)
  source?: BrainDumpSource;
}
