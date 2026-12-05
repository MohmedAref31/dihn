import { RecurrenceCadence } from '@adhd-sec-brain/shared';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { GoalEntity } from './goal.entity';
import { WorkspaceEntity } from './workspace.entity';

@Entity({ name: 'goal_recurring_steps' })
@Index('idx_recurring_steps_workspace_active', ['workspaceId', 'isActive'])
@Index('idx_recurring_steps_goal', ['goalId'])
export class GoalRecurringStepEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @ManyToOne(() => WorkspaceEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: WorkspaceEntity;

  @Column({ name: 'goal_id', type: 'uuid' })
  goalId!: string;

  @ManyToOne(() => GoalEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'goal_id' })
  goal!: GoalEntity;

  @Column({ type: 'varchar', length: 240 })
  title!: string;

  @Column({ name: 'entry_step', type: 'text' })
  entryStep!: string;

  @Column({ name: 'estimated_minutes', type: 'int', default: 10 })
  estimatedMinutes!: number;

  @Column({ type: 'varchar', length: 16, default: RecurrenceCadence.DAILY })
  cadence!: RecurrenceCadence;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'last_spawned_logical_date', type: 'varchar', length: 10, nullable: true })
  lastSpawnedLogicalDate!: string | null;

  @Column({ name: 'last_completed_logical_date', type: 'varchar', length: 10, nullable: true })
  lastCompletedLogicalDate!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
