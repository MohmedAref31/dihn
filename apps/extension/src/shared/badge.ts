import {
  FocusSessionDto,
  FocusSessionMode,
  FocusSessionStatus,
} from '@adhd-sec-brain/shared';

export interface BadgeState {
  text: string;
  color: string;
  finishedNow: boolean;
}

export function computeBadgeState(
  session: FocusSessionDto | null,
  nowMs: number,
): BadgeState {
  if (!session) {
    return { text: '', color: '#E12D48', finishedNow: false };
  }

  if (session.status === FocusSessionStatus.PAUSED) {
    return { text: '⏸', color: '#E09F3E', finishedNow: false };
  }

  if (
    session.status === FocusSessionStatus.COMPLETED ||
    session.status === FocusSessionStatus.ENDED_EARLY
  ) {
    return { text: '', color: '#E12D48', finishedNow: false };
  }

  const startMs = new Date(session.startedAt).getTime();
  const elapsedSec = Math.max(
    0,
    Math.floor((nowMs - startMs) / 1000) - session.totalPausedSeconds,
  );

  if (
    session.mode === FocusSessionMode.OPEN ||
    session.plannedSeconds === null
  ) {
    const mins = Math.max(1, Math.floor(elapsedSec / 60));
    return {
      text: `${mins}m`,
      color: '#34A876',
      finishedNow: false,
    };
  }

  const remainingSec = Math.max(0, session.plannedSeconds - elapsedSec);
  if (remainingSec === 0) {
    return { text: '✓', color: '#34A876', finishedNow: true };
  }

  const mins = Math.ceil(remainingSec / 60);
  return {
    text: remainingSec < 60 ? '<1m' : `${mins}m`,
    color: '#E12D48',
    finishedNow: false,
  };
}
