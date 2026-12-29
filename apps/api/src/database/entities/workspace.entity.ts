import {
  CoachingTone,
  DEFAULT_DOPAMINE_MENU,
  DEFAULT_EVENING_WIND_DOWN_HOUR,
  DEFAULT_PRAYER_BUFFER_MINUTES,
  EnergyState,
  LOGICAL_DAY_START_HOUR,
  PrayerCalcMethod,
  SensoryTheme,
  SoundscapeType,
  VisualTimerStyle,
  WorkweekPreset,
} from '@adhd-sec-brain/shared';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'workspaces' })
export class WorkspaceEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 120 })
  name!: string;

  @Column({ name: 'default_locale', type: 'varchar', length: 8, default: 'ar' })
  defaultLocale!: string;

  @Column({ type: 'varchar', length: 64, default: 'Africa/Cairo' })
  timezone!: string;

  @Column({ name: 'max_today_cap', type: 'int', default: 3 })
  maxTodayCap!: number;

  @Column({ name: 'max_spotlight_goals', type: 'int', default: 3 })
  maxSpotlightGoals!: number;

  @Column({ name: 'coaching_tone', type: 'varchar', length: 16, default: CoachingTone.WARM })
  coachingTone!: CoachingTone;

  @Column({ name: 'sensory_theme', type: 'varchar', length: 16, default: SensoryTheme.OBSIDIAN })
  sensoryTheme!: SensoryTheme;

  @Column({ name: 'timer_style', type: 'varchar', length: 16, default: VisualTimerStyle.DISK })
  timerStyle!: VisualTimerStyle;

  @Column({ type: 'varchar', length: 16, default: SoundscapeType.BROWN })
  soundscape!: SoundscapeType;

  @Column({ name: 'auto_play_audio_on_focus', type: 'boolean', default: false })
  autoPlayAudioOnFocus!: boolean;

  @Column({ name: 'default_focus_minutes', type: 'int', default: 2 })
  defaultFocusMinutes!: number;

  @Column({ name: 'hyperfocus_check_minutes', type: 'int', nullable: true, default: 45 })
  hyperfocusCheckMinutes!: number | null;

  @Column({
    name: 'evening_wind_down_hour',
    type: 'int',
    default: DEFAULT_EVENING_WIND_DOWN_HOUR,
  })
  eveningWindDownHour!: number;

  @Column({ name: 'logical_day_start_hour', type: 'int', default: LOGICAL_DAY_START_HOUR })
  logicalDayStartHour!: number;

  @Column({ name: 'workweek_preset', type: 'varchar', length: 16, default: WorkweekPreset.SUN_THU })
  workweekPreset!: WorkweekPreset;

  @Column({ name: 'current_energy', type: 'varchar', length: 16, default: EnergyState.STEADY })
  currentEnergy!: EnergyState;

  @Column({ name: 'current_energy_logical_date', type: 'varchar', length: 10, nullable: true })
  currentEnergyLogicalDate!: string | null;

  @Column({ name: 'current_energy_updated_at', type: 'timestamptz', nullable: true })
  currentEnergyUpdatedAt!: Date | null;

  @Column({
    name: 'dopamine_menu',
    type: 'jsonb',
    default: () => `'${JSON.stringify([...DEFAULT_DOPAMINE_MENU])}'::jsonb`,
  })
  dopamineMenu!: string[];

  @Column({ name: 'notifications_enabled', type: 'boolean', default: false })
  notificationsEnabled!: boolean;

  @Column({ name: 'onboarding_completed', type: 'boolean', default: false })
  onboardingCompleted!: boolean;

  @Column({ name: 'prayer_preset_enabled', type: 'boolean', default: true })
  prayerPresetEnabled!: boolean;

  @Column({ name: 'prayer_city_key', type: 'varchar', length: 64, nullable: true })
  prayerCityKey!: string | null;

  @Column({ name: 'prayer_lat', type: 'double precision', nullable: true })
  prayerLat!: number | null;

  @Column({ name: 'prayer_lng', type: 'double precision', nullable: true })
  prayerLng!: number | null;

  @Column({ name: 'prayer_calc_method', type: 'varchar', length: 32, nullable: true })
  prayerCalcMethod!: PrayerCalcMethod | null;

  @Column({
    name: 'prayer_buffer_minutes',
    type: 'int',
    default: DEFAULT_PRAYER_BUFFER_MINUTES,
  })
  prayerBufferMinutes!: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
