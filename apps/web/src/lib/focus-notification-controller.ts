import {
  FocusSessionDto,
  FocusSessionMode,
  FocusSessionStatus,
} from '@adhd-sec-brain/shared';
import { isTempId } from './optimistic-workspace-engine';

export const FOCUS_NOTIFICATION_TAG = 'dihn-focus-session';

export interface NotificationActionOption {
  action: 'pause' | 'resume' | 'finish';
  title: string;
}

export interface SwNotificationPayload {
  tag: string;
  body: string;
  icon: string;
  badge: string;
  silent: boolean;
  renotify: boolean;
  requireInteraction: boolean;
  actions: NotificationActionOption[];
  data: {
    sessionId: string;
    status: FocusSessionStatus;
    taskTitle: string | null;
    goalTitle: string | null;
    mode: FocusSessionMode;
    plannedSeconds: number | null;
    startedAt: string;
    pausedAt: string | null;
    totalPausedSeconds: number;
    targetEndAt: string | null;
    anchorLabel: string | null;
    url: string;
  };
}

export interface NotificationLike {
  tag?: string;
  close: () => void;
}

export interface RegistrationLike {
  showNotification: (
    title: string,
    options: SwNotificationPayload,
  ) => Promise<void>;
  getNotifications: (filter?: { tag?: string }) => Promise<NotificationLike[]>;
}

export interface MediaMetadataLike {
  title: string;
  artist: string;
  album?: string;
  artwork: Array<{ src: string; sizes: string; type: string }>;
}

export interface MediaSessionLike {
  metadata: MediaMetadataLike | null;
  playbackState: 'none' | 'paused' | 'playing';
  setActionHandler: (
    action: 'play' | 'pause',
    handler: (() => void) | null,
  ) => void;
  setPositionState?: (state: {
    duration: number;
    playbackRate?: number;
    position: number;
  }) => void;
}

export interface FocusNotificationDeps {
  isMobileOrStandalone: () => boolean;
  getRegistration: () => Promise<RegistrationLike | null>;
  getMediaSession: () => MediaSessionLike | null;
  getPermission: () => NotificationPermission | 'unsupported';
  createMetadata?: (init: MediaMetadataLike) => MediaMetadataLike;
  now?: () => number;
}

export interface FocusNotificationSyncInput {
  session: FocusSessionDto | null;
  soundscapePlaying: boolean;
  notificationsEnabled: boolean;
  onPauseSession: (sessionId: string) => void | Promise<void>;
  onResumeSession: (sessionId: string) => void | Promise<void>;
}

export function isMobileOrStandaloneClient(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator;
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (nav as { standalone?: boolean }).standalone === true;
  if (isStandalone) return true;
  const ua = nav.userAgent || '';
  const isMobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return isMobileUa || isCoarsePointer;
}

export function computeElapsedSeconds(
  session: FocusSessionDto,
  nowMs: number,
): number {
  const endMs =
    session.status === FocusSessionStatus.PAUSED && session.pausedAt
      ? new Date(session.pausedAt).getTime()
      : nowMs;
  const startMs = new Date(session.startedAt).getTime();
  return Math.max(
    0,
    Math.floor((endMs - startMs) / 1000) - session.totalPausedSeconds,
  );
}

function formatArabicClock(ms: number): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    const d = new Date(ms);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
}

export function buildFocusNotificationContent(
  session: FocusSessionDto,
  nowMs: number,
): { title: string; options: SwNotificationPayload } {
  const title = session.taskTitle?.trim() || 'جلسة تركيز حرة';
  const elapsedSec = computeElapsedSeconds(session, nowMs);
  const elapsedMins = Math.max(0, Math.floor(elapsedSec / 60));
  const isPaused = session.status === FocusSessionStatus.PAUSED;
  const isTimed =
    session.mode !== FocusSessionMode.OPEN &&
    session.plannedSeconds !== null &&
    session.plannedSeconds > 0;

  let body: string;
  if (isPaused) {
    if (session.targetEndAt && session.anchorLabel) {
      const remainingSec = Math.max(
        0,
        Math.floor((new Date(session.targetEndAt).getTime() - nowMs) / 1000),
      );
      const remainingMins = Math.max(0, Math.ceil(remainingSec / 60));
      body = `متوقفة مؤقتاً • متبقٍ ${remainingMins} د حتى ${session.anchorLabel}`;
    } else {
      body = `متوقفة مؤقتاً • أنجزت ${elapsedMins} د`;
    }
  } else if (isTimed && session.plannedSeconds !== null) {
    const remainingSec = session.targetEndAt
      ? Math.max(
          0,
          Math.floor((new Date(session.targetEndAt).getTime() - nowMs) / 1000),
        )
      : Math.max(0, session.plannedSeconds - elapsedSec);
    if (remainingSec === 0) {
      body = session.anchorLabel
        ? `حان وقت ${session.anchorLabel}. افتح ذِهن لإغلاق الجلسة.`
        : 'انتهى الوقت المخطط. افتح ذِهن لإغلاق الجلسة أو المتابعة.';
    } else {
      const remainingMins = Math.max(1, Math.ceil(remainingSec / 60));
      const endLabel = formatArabicClock(
        session.targetEndAt
          ? new Date(session.targetEndAt).getTime()
          : nowMs + remainingSec * 1000,
      );
      body = session.anchorLabel
        ? `متبقٍ ${remainingMins} د • حتى ${session.anchorLabel} (${endLabel})`
        : `متبقٍ ${remainingMins} د • ينتهي ${endLabel}`;
    }
  } else {
    body = `جلسة مفتوحة • مضى ${elapsedMins} د`;
  }

  const actions: NotificationActionOption[] = [
    isPaused
      ? { action: 'resume', title: 'استئناف' }
      : { action: 'pause', title: 'إيقاف مؤقت' },
    { action: 'finish', title: 'إنهاء' },
  ];

  return {
    title,
    options: {
      tag: FOCUS_NOTIFICATION_TAG,
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-72.png',
      silent: true,
      renotify: false,
      requireInteraction: !isPaused,
      actions,
      data: {
        sessionId: session.id,
        status: session.status,
        taskTitle: session.taskTitle,
        goalTitle: session.goalTitle,
        mode: session.mode,
        plannedSeconds: session.plannedSeconds,
        startedAt: session.startedAt,
        pausedAt: session.pausedAt,
        totalPausedSeconds: session.totalPausedSeconds,
        targetEndAt: session.targetEndAt,
        anchorLabel: session.anchorLabel,
        url: '/app?focus=1',
      },
    },
  };
}

function getTransitionKey(session: FocusSessionDto): string {
  return `${session.id}:${session.status}:${session.plannedSeconds ?? 'open'}:${session.targetEndAt ?? ''}`;
}

export class FocusNotificationController {
  private dismissedSessionId: string | null = null;
  private lastTransitionKey: string | null = null;
  private mediaSessionActiveForId: string | null = null;
  private readonly now: () => number;
  private readonly createMetadata: (init: MediaMetadataLike) => MediaMetadataLike;

  constructor(private readonly deps: FocusNotificationDeps) {
    this.now = deps.now ?? (() => Date.now());
    this.createMetadata =
      deps.createMetadata ??
      ((init) => {
        if (typeof globalThis !== 'undefined' && 'MediaMetadata' in globalThis) {
          const Ctor = (
            globalThis as unknown as {
              MediaMetadata: new (meta: MediaMetadataLike) => MediaMetadataLike;
            }
          ).MediaMetadata;
          return new Ctor(init);
        }
        return init;
      });
  }

  markDismissed(sessionId: string): void {
    this.dismissedSessionId = sessionId;
  }

  async sync(input: FocusNotificationSyncInput, isPeriodicTick = false): Promise<void> {
    const nowMs = this.now();
    this.syncMediaSession(input, nowMs);
    await this.syncSwNotification(input, nowMs, isPeriodicTick);
  }

  async clear(): Promise<void> {
    this.dismissedSessionId = null;
    this.lastTransitionKey = null;
    this.mediaSessionActiveForId = null;
    this.clearMediaSession();
    await this.closeSwNotifications();
  }

  private async syncSwNotification(
    input: FocusNotificationSyncInput,
    nowMs: number,
    isPeriodicTick: boolean,
  ): Promise<void> {
    const { session, notificationsEnabled } = input;

    if (!session || !notificationsEnabled) {
      this.dismissedSessionId = null;
      this.lastTransitionKey = null;
      await this.closeSwNotifications();
      return;
    }

    if (!this.deps.isMobileOrStandalone()) {
      return;
    }

    if (isTempId(session.id)) {
      return;
    }

    if (this.deps.getPermission() !== 'granted') {
      return;
    }

    const transitionKey = getTransitionKey(session);
    const isExplicitTransition = this.lastTransitionKey !== transitionKey;
    if (isExplicitTransition) {
      this.dismissedSessionId = null;
      this.lastTransitionKey = transitionKey;
    } else if (isPeriodicTick && this.dismissedSessionId === session.id) {
      return;
    }

    if (this.dismissedSessionId === session.id && !isExplicitTransition) {
      return;
    }

    const registration = await this.deps.getRegistration();
    if (!registration) return;

    const { title, options } = buildFocusNotificationContent(session, nowMs);
    try {
      await registration.showNotification(title, options);
    } catch {
      // Graceful fallback on platforms restricting notification actions (e.g. iOS Safari)
    }
  }

  private async closeSwNotifications(): Promise<void> {
    try {
      const registration = await this.deps.getRegistration();
      if (!registration) return;
      const existing = await registration.getNotifications({
        tag: FOCUS_NOTIFICATION_TAG,
      });
      for (const n of existing) {
        n.close();
      }
    } catch {
      // ignore
    }
  }

  private syncMediaSession(
    input: FocusNotificationSyncInput,
    nowMs: number,
  ): void {
    const ms = this.deps.getMediaSession();
    if (!ms) return;

    const { session, soundscapePlaying, onPauseSession, onResumeSession } = input;
    const keepPausedForResume = Boolean(
      session &&
        session.status === FocusSessionStatus.PAUSED &&
        this.mediaSessionActiveForId === session.id,
    );

    if (!session || (!soundscapePlaying && !keepPausedForResume)) {
      this.mediaSessionActiveForId = null;
      this.clearMediaSession();
      return;
    }

    if (soundscapePlaying) {
      this.mediaSessionActiveForId = session.id;
    }

    const title = session.taskTitle?.trim() || 'جلسة تركيز حرة';
    const artist = session.goalTitle?.trim() || 'ذِهن · جلسة تركيز';

    try {
      ms.metadata = this.createMetadata({
        title,
        artist,
        album: 'ذِهن',
        artwork: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      });
      ms.playbackState =
        session.status === FocusSessionStatus.PAUSED ? 'paused' : 'playing';

      ms.setActionHandler('play', () => {
        void onResumeSession(session.id);
      });
      ms.setActionHandler('pause', () => {
        void onPauseSession(session.id);
      });

      if (
        ms.setPositionState &&
        session.mode !== FocusSessionMode.OPEN &&
        session.plannedSeconds !== null &&
        Number.isFinite(session.plannedSeconds) &&
        session.plannedSeconds > 0
      ) {
        const elapsed = computeElapsedSeconds(session, nowMs);
        const duration = session.targetEndAt
          ? Math.max(
              1,
              Math.floor(
                (new Date(session.targetEndAt).getTime() -
                  new Date(session.startedAt).getTime()) /
                  1000,
              ),
            )
          : session.plannedSeconds;
        const position = session.targetEndAt
          ? Math.max(
              0,
              Math.min(
                duration,
                Math.floor((nowMs - new Date(session.startedAt).getTime()) / 1000),
              ),
            )
          : Math.max(0, Math.min(duration, elapsed));
        ms.setPositionState({
          duration,
          playbackRate: session.status === FocusSessionStatus.PAUSED ? 0 : 1,
          position,
        });
      }
    } catch {
      // Ignore platform Media Session quirks (e.g. older Safari or position bounds)
    }
  }

  private clearMediaSession(): void {
    const ms = this.deps.getMediaSession();
    if (!ms) return;
    try {
      ms.playbackState = 'none';
      ms.metadata = null;
      ms.setActionHandler('play', null);
      ms.setActionHandler('pause', null);
    } catch {
      // ignore
    }
  }
}

export function createBrowserFocusNotificationController(): FocusNotificationController {
  return new FocusNotificationController({
    isMobileOrStandalone: isMobileOrStandaloneClient,
    getRegistration: async () => {
      if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
        return null;
      }
      try {
        const reg = await navigator.serviceWorker.ready;
        return reg as unknown as RegistrationLike;
      } catch {
        return null;
      }
    },
    getMediaSession: () => {
      if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
        return null;
      }
      return navigator.mediaSession as unknown as MediaSessionLike;
    },
    getPermission: () => {
      if (typeof window === 'undefined' || !('Notification' in window)) {
        return 'unsupported';
      }
      return Notification.permission;
    },
  });
}
