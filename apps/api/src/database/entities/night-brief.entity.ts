import { MorningEnergy } from '@adhd-sec-brain/shared';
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
import { TaskEntity } from './task.entity';
import { WorkspaceEntity } from './workspace.entity';

@Entity({ name: 'night_briefs' })
@Index('uq_night_briefs_workspace_date', ['workspaceId', 'targetLogicalDate'], {
  unique: true,
})
export class NightBriefEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @ManyToOne(() => WorkspaceEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: WorkspaceEntity;

  @Column({ name: 'target_logical_date', type: 'varchar', length: 10 })
  targetLogicalDate!: string;

  @Column({ name: 'task_id', type: 'uuid', nullable: true })
  taskId!: string | null;

  @ManyToOne(() => TaskEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'task_id' })
  task!: TaskEntity | null;

  @Column({ name: 'first_move_title', type: 'varchar', length: 240 })
  firstMoveTitle!: string;

  @Column({
    name: 'morning_energy',
    type: 'varchar',
    length: 16,
    default: MorningEnergy.OK,
  })
  morningEnergy!: MorningEnergy;

  @Column({ name: 'applied_at', type: 'timestamptz', nullable: true })
  appliedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
