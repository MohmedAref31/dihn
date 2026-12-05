import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateParkedCaptureDto {
  @IsOptional()
  @IsString()
  @MaxLength(240)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  url?: string;
}

export class PromoteParkedCaptureDto {
  @IsOptional()
  @IsString()
  @MaxLength(280)
  entryStep?: string;
}
