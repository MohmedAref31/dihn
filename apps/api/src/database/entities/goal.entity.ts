import { GoalHorizon, GoalStatus } from '@adhd-sec-brain/shared';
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
import { WorkspaceEntity } from './workspace.entity';

@Entity({ name: 'goals' })
@Index('idx_goals_workspace_status', ['workspaceId', 'status'])
export class GoalEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @ManyToOne(() => WorkspaceEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: WorkspaceEntity;

  @Column({ type: 'varchar', length: 180 })
  title!: string;

  @Column({ type: 'varchar', length: 16 })
  horizon!: GoalHorizon;

  @Column({ type: 'varchar', length: 16, default: GoalStatus.SPOTLIGHT })
  status!: GoalStatus;

  @Column({ name: 'target_at', type: 'timestamptz', nullable: true })
  targetAt!: Date | null;

  @Column({ name: 'checkpoint_at', type: 'timestamptz', nullable: true })
  checkpointAt!: Date | null;

  @Column({ name: 'completed_steps_count', type: 'int', default: 0 })
  completedStepsCount!: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
