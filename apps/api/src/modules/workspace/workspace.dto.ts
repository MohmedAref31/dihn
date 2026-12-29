import {
  CoachingTone,
  EnergyState,
  MAX_DEFAULT_FOCUS_MINUTES,
  MAX_FOCUS_CAP,
  MAX_SPOTLIGHT_GOALS_CAP,
  MIN_DEFAULT_FOCUS_MINUTES,
  MIN_FOCUS_CAP,
  MIN_SPOTLIGHT_GOALS_CAP,
  PrayerCalcMethod,
  SensoryTheme,
  SoundscapeType,
  VisualTimerStyle,
  WorkweekPreset,
} from '@adhd-sec-brain/shared';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class UpdateFocusProfileDto {
  @IsOptional()
  @IsEnum(CoachingTone)
  coachingTone?: CoachingTone;

  @IsOptional()
  @IsEnum(SensoryTheme)
  sensoryTheme?: SensoryTheme;

  @IsOptional()
  @IsEnum(VisualTimerStyle)
  timerStyle?: VisualTimerStyle;

  @IsOptional()
  @IsEnum(SoundscapeType)
  soundscape?: SoundscapeType;

  @IsOptional()
  @IsBoolean()
  autoPlayAudioOnFocus?: boolean;

  @IsOptional()
  @IsInt()
  @Min(MIN_DEFAULT_FOCUS_MINUTES)
  @Max(MAX_DEFAULT_FOCUS_MINUTES)
  defaultFocusMinutes?: number;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @IsIn([45, 60])
  hyperfocusCheckMinutes?: number | null;

  @IsOptional()
  @IsInt()
  @Min(18)
  @Max(23)
  eveningWindDownHour?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(6)
  logicalDayStartHour?: number;

  @IsOptional()
  @IsEnum(WorkweekPreset)
  workweekPreset?: WorkweekPreset;

  @IsOptional()
  @IsInt()
  @Min(MIN_FOCUS_CAP)
  @Max(MAX_FOCUS_CAP)
  maxTodayCap?: number;

  @IsOptional()
  @IsInt()
  @Min(MIN_SPOTLIGHT_GOALS_CAP)
  @Max(MAX_SPOTLIGHT_GOALS_CAP)
  maxSpotlightGoals?: number;

  @IsOptional()
  @IsEnum(EnergyState)
  currentEnergy?: EnergyState;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(120, { each: true })
  dopamineMenu?: string[];

  @IsOptional()
  @IsBoolean()
  notificationsEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  onboardingCompleted?: boolean;

  @IsOptional()
  @IsBoolean()
  prayerPresetEnabled?: boolean;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(64)
  prayerCityKey?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsNumber()
  @Min(-90)
  @Max(90)
  prayerLat?: number | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsNumber()
  @Min(-180)
  @Max(180)
  prayerLng?: number | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsEnum(PrayerCalcMethod)
  prayerCalcMethod?: PrayerCalcMethod | null;

  @IsOptional()
  @IsInt()
  @IsIn([0, 5, 10, 15])
  prayerBufferMinutes?: number;
}

export class UpdateEnergyDto {
  @IsEnum(EnergyState)
  energy!: EnergyState;
}
