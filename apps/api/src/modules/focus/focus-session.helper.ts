import {
  FocusSessionDto,
  FocusSessionMode,
  FocusSessionStatus,
  MIN_FOCUS_RECORD_SECONDS,
  OPEN_SESSION_STALE_SECONDS,
} from '@adhd-sec-brain/shared';
import { EntityManager, In } from 'typeorm';
import { FocusSessionEntity } from '../../database/entities/index';

export function computeElapsedFocusSeconds(
  session: FocusSessionEntity,
  now: Date,
): number {
  if (
    session.status === FocusSessionStatus.COMPLETED ||
    session.status === FocusSessionStatus.ENDED_EARLY
  ) {
    return session.actualSeconds;
  }

  const effectiveEnd =
    session.status === FocusSessionStatus.PAUSED && session.pausedAt
      ? session.pausedAt
      : now;

  const diffSec = Math.floor(
    (effectiveEnd.getTime() - session.startedAt.getTime()) / 1000,
  );
  return Math.max(0, diffSec - session.totalPausedSeconds);
}

export function toFocusSessionDto(
  session: FocusSessionEntity,
  now: Date,
  titles?: { taskTitle?: string | null; goalTitle?: string | null },
): FocusSessionDto {
  const actualSeconds = computeElapsedFocusSeconds(session, now);
  const needsDurationConfirm =
    (session.status === FocusSessionStatus.ACTIVE ||
      session.status === FocusSessionStatus.PAUSED) &&
    session.mode === FocusSessionMode.OPEN &&
    actualSeconds > OPEN_SESSION_STALE_SECONDS;

  return {
    id: session.id,
    taskId: session.taskId,
    taskTitle: titles?.taskTitle ?? session.task?.title ?? null,
    goalId: session.goalId,
    goalTitle: titles?.goalTitle ?? session.goal?.title ?? null,
    mode: session.mode,
    status: session.status,
    plannedSeconds: session.plannedSeconds,
    actualSeconds,
    totalPausedSeconds: session.totalPausedSeconds,
    startedAt: session.startedAt.toISOString(),
    pausedAt: session.pausedAt ? session.pausedAt.toISOString() : null,
    endedAt: session.endedAt ? session.endedAt.toISOString() : null,
    needsDurationConfirm,
  };
}

export async function finalizeFocusSession(
  manager: EntityManager,
  session: FocusSessionEntity,
  now: Date,
  options?: { status?: FocusSessionStatus; overrideMinutes?: number },
): Promise<FocusSessionEntity | null> {
  const repo = manager.getRepository(FocusSessionEntity);

  if (session.status === FocusSessionStatus.PAUSED && session.pausedAt) {
    const extraPause = Math.max(
      0,
      Math.floor((now.getTime() - session.pausedAt.getTime()) / 1000),
    );
    session.totalPausedSeconds += extraPause;
    session.pausedAt = null;
  }

  let finalSeconds =
    options?.overrideMinutes !== undefined
      ? Math.max(0, Math.round(options.overrideMinutes * 60))
      : computeElapsedFocusSeconds(
          { ...session, status: FocusSessionStatus.ACTIVE } as FocusSessionEntity,
          now,
        );

  if (
    options?.overrideMinutes === undefined &&
    session.plannedSeconds !== null &&
    session.mode !== FocusSessionMode.OPEN
  ) {
    finalSeconds = Math.min(finalSeconds, session.plannedSeconds);
  }

  if (finalSeconds < MIN_FOCUS_RECORD_SECONDS) {
    await repo.delete({ id: session.id });
    return null;
  }

  const targetStatus =
    options?.status ??
    (session.plannedSeconds !== null && finalSeconds >= session.plannedSeconds
      ? FocusSessionStatus.COMPLETED
      : FocusSessionStatus.ENDED_EARLY);

  session.actualSeconds = finalSeconds;
  session.status = targetStatus;
  session.endedAt = now;
  return repo.save(session);
}

export async function closeActiveSessionsForTask(
  manager: EntityManager,
  workspaceId: string,
  taskId: string,
  now: Date,
): Promise<void> {
  const repo = manager.getRepository(FocusSessionEntity);
  const openSessions = await repo.find({
    where: {
      workspaceId,
      taskId,
      status: In([FocusSessionStatus.ACTIVE, FocusSessionStatus.PAUSED]),
    },
  });

  for (const s of openSessions) {
    await finalizeFocusSession(manager, s, now, {
      status: FocusSessionStatus.ENDED_EARLY,
    });
  }
}
