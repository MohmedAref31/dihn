import { BrainDumpSource } from '@adhd-sec-brain/shared';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { WorkspaceEntity } from './workspace.entity';

@Entity({ name: 'brain_dumps' })
@Index('idx_brain_dumps_workspace_created', ['workspaceId', 'createdAt'])
export class BrainDumpEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @ManyToOne(() => WorkspaceEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: WorkspaceEntity;

  @Column({ name: 'raw_text', type: 'text' })
  rawText!: string;

  @Column({ type: 'varchar', length: 16, default: BrainDumpSource.TEXT })
  source!: BrainDumpSource;

  @Column({ name: 'ai_summary', type: 'text' })
  aiSummary!: string;

  @Column({ name: 'provider_used', type: 'varchar', length: 40 })
  providerUsed!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
