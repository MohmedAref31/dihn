import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateParkedCaptureDto {
  @IsString()
  @MinLength(1)
  @MaxLength(240)
  title!: string;
}

export class PromoteParkedCaptureDto {
  @IsOptional()
  @IsString()
  @MaxLength(280)
  entryStep?: string;
}
