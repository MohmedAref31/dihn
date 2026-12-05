import { MicroStepKind } from '@adhd-sec-brain/shared';
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { TaskEntity } from './task.entity';

@Entity({ name: 'task_micro_steps' })
@Index('idx_micro_steps_workspace_task_kind', ['workspaceId', 'taskId', 'kind', 'position'])
export class TaskMicroStepEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'workspace_id', type: 'uuid' })
  workspaceId!: string;

  @Column({ name: 'task_id', type: 'uuid' })
  taskId!: string;

  @ManyToOne(() => TaskEntity, (task) => task.microSteps, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'task_id' })
  task!: TaskEntity;

  @Column({ type: 'varchar', length: 16 })
  kind!: MicroStepKind;

  @Column({ type: 'varchar', length: 280 })
  label!: string;

  @Column({ name: 'is_done', type: 'boolean', default: false })
  isDone!: boolean;

  @Column({ type: 'int', default: 0 })
  position!: number;
}
