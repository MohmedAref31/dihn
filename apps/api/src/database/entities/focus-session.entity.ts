import { FocusSessionMode, FocusSessionStatus } from '@adhd-sec-brain/shared';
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
import { TaskEntity } from './task.entity';
import { WorkspaceEntity } from './workspace.entity';

@Entity({ name: 'focus_sessions' })
@Index('idx_focus_sessions_workspace_status', ['workspaceId', 'status'])
@Index('idx_focus_sessions_workspace_started', ['workspaceId', 'startedAt'])
export class FocusSessionEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @ManyToOne(() => WorkspaceEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: WorkspaceEntity;

  @Column({ name: 'task_id', type: 'uuid', nullable: true })
  taskId!: string | null;

  @ManyToOne(() => TaskEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'task_id' })
  task!: TaskEntity | null;

  @Column({ name: 'goal_id', type: 'uuid', nullable: true })
  goalId!: string | null;

  @ManyToOne(() => GoalEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'goal_id' })
  goal!: GoalEntity | null;

  @Column({ type: 'varchar', length: 16 })
  mode!: FocusSessionMode;

  @Column({ type: 'varchar', length: 16 })
  status!: FocusSessionStatus;

  @Column({ name: 'planned_seconds', type: 'int', nullable: true })
  plannedSeconds!: number | null;

  @Column({ name: 'actual_seconds', type: 'int', default: 0 })
  actualSeconds!: number;

  @Column({ name: 'total_paused_seconds', type: 'int', default: 0 })
  totalPausedSeconds!: number;

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt!: Date;

  @Column({ name: 'paused_at', type: 'timestamptz', nullable: true })
  pausedAt!: Date | null;

  @Column({ name: 'ended_at', type: 'timestamptz', nullable: true })
  endedAt!: Date | null;

  @Column({ name: 'target_end_at', type: 'timestamptz', nullable: true })
  targetEndAt!: Date | null;

  @Column({ name: 'anchor_label', type: 'varchar', length: 64, nullable: true })
  anchorLabel!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
