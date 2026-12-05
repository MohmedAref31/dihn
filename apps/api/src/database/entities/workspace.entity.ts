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

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
