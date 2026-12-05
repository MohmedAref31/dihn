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

export class TranscribeVoiceDto {
  @IsString()
  @MinLength(10)
  @MaxLength(10_000_000)
  audioBase64!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(64)
  mimeType!: string;
}
