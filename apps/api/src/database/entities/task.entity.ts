import { TaskBucket, TaskEnergyCost } from '@adhd-sec-brain/shared';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { BrainDumpEntity } from './brain-dump.entity';
import { GoalEntity } from './goal.entity';
import { SavePointEntity } from './save-point.entity';
import { TaskMicroStepEntity } from './task-micro-step.entity';
import { WorkspaceEntity } from './workspace.entity';

@Entity({ name: 'tasks' })
@Index('idx_tasks_workspace_bucket_order', ['workspaceId', 'bucket', 'sortOrder'])
@Index('idx_tasks_workspace_checkpoint', ['workspaceId', 'checkpointAt'])
export class TaskEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @ManyToOne(() => WorkspaceEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: WorkspaceEntity;

  @Column({ name: 'goal_id', type: 'uuid', nullable: true })
  goalId!: string | null;

  @ManyToOne(() => GoalEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'goal_id' })
  goal!: GoalEntity | null;

  @Column({ name: 'brain_dump_id', type: 'uuid', nullable: true })
  brainDumpId!: string | null;

  @ManyToOne(() => BrainDumpEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'brain_dump_id' })
  brainDump!: BrainDumpEntity | null;

  @Column({ name: 'recurring_step_id', type: 'uuid', nullable: true })
  recurringStepId!: string | null;

  @Column({ name: 'recurring_logical_date', type: 'varchar', length: 10, nullable: true })
  recurringLogicalDate!: string | null;

  @Column({ type: 'varchar', length: 240 })
  title!: string;

  @Column({ type: 'varchar', length: 16 })
  bucket!: TaskBucket;

  @Column({ name: 'entry_step', type: 'text' })
  entryStep!: string;

  @Column({ name: 'estimated_minutes', type: 'int', default: 5 })
  estimatedMinutes!: number;

  @Column({ name: 'energy_cost', type: 'varchar', length: 16, default: TaskEnergyCost.MEDIUM })
  energyCost!: TaskEnergyCost;

  @Column({ name: 'due_at', type: 'timestamptz', nullable: true })
  dueAt!: Date | null;

  @Column({ name: 'checkpoint_at', type: 'timestamptz', nullable: true })
  checkpointAt!: Date | null;

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder!: number;

  @Column({ name: 'last_touched_at', type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  lastTouchedAt!: Date;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt!: Date | null;

  @OneToMany(() => TaskMicroStepEntity, (step) => step.task)
  microSteps!: TaskMicroStepEntity[];

  @OneToMany(() => SavePointEntity, (sp) => sp.task)
  savePoints!: SavePointEntity[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
