import { FOCUS_CAP_TOTAL, TaskBucket } from '@adhd-sec-brain/shared';
import { EntityManager, In } from 'typeorm';
import { TaskEntity } from '../../database/entities/index';

export async function resolveNextFocusBucket(
  manager: EntityManager,
  workspaceId: string,
): Promise<TaskBucket> {
  const taskRepo = manager.getRepository(TaskEntity);
  const [hasNow, activeFocusCount] = await Promise.all([
    taskRepo.exist({ where: { workspaceId, bucket: TaskBucket.NOW } }),
    taskRepo.count({
      where: { workspaceId, bucket: In([TaskBucket.NOW, TaskBucket.TODAY]) },
    }),
  ]);

  if (!hasNow) return TaskBucket.NOW;
  if (activeFocusCount < FOCUS_CAP_TOTAL) return TaskBucket.TODAY;
  return TaskBucket.LATER;
}
