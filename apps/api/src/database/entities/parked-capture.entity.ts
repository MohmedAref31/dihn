import { MemoryNoteKind } from '@adhd-sec-brain/shared';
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
import { BrainDumpEntity } from './brain-dump.entity';
import { GoalEntity } from './goal.entity';
import { TaskEntity } from './task.entity';
import { WorkspaceEntity } from './workspace.entity';

@Entity({ name: 'parked_captures' })
@Index('idx_parked_captures_workspace', ['workspaceId', 'createdAt'])
@Index('idx_parked_captures_workspace_goal', ['workspaceId', 'goalId'])
@Index('idx_parked_captures_workspace_task', ['workspaceId', 'linkedTaskId'])
export class ParkedCaptureEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @ManyToOne(() => WorkspaceEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: WorkspaceEntity;

  @Column({ name: 'brain_dump_id', type: 'uuid', nullable: true })
  brainDumpId!: string | null;

  @ManyToOne(() => BrainDumpEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'brain_dump_id' })
  brainDump!: BrainDumpEntity | null;

  @Column({ type: 'varchar', length: 240 })
  title!: string;

  @Column({ type: 'text', nullable: true })
  body!: string | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  url!: string | null;

  @Column({ type: 'varchar', length: 16, default: MemoryNoteKind.IDEA })
  kind!: MemoryNoteKind;

  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  tags!: string[];

  @Column({ name: 'goal_id', type: 'uuid', nullable: true })
  goalId!: string | null;

  @ManyToOne(() => GoalEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'goal_id' })
  goal!: GoalEntity | null;

  @Column({ name: 'linked_task_id', type: 'uuid', nullable: true })
  linkedTaskId!: string | null;

  @ManyToOne(() => TaskEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'linked_task_id' })
  linkedTask!: TaskEntity | null;

  @Column({ name: 'promoted_task_id', type: 'uuid', nullable: true })
  promotedTaskId!: string | null;

  @Column({ name: 'is_pinned', type: 'boolean', default: false })
  isPinned!: boolean;

  @Column({ name: 'archived_at', type: 'timestamptz', nullable: true })
  archivedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
