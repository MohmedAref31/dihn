import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { BrainDumpEntity } from './brain-dump.entity';
import { WorkspaceEntity } from './workspace.entity';

@Entity({ name: 'parked_captures' })
@Index('idx_parked_captures_workspace', ['workspaceId', 'createdAt'])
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

  @Column({ type: 'varchar', length: 1000, nullable: true })
  url!: string | null;

  @Column({ name: 'promoted_task_id', type: 'uuid', nullable: true })
  promotedTaskId!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
