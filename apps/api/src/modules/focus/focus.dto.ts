import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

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
