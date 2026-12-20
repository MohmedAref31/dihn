import type {
  CockpitBoardDto,
  FocusSessionDto,
  FocusSessionStatus,
  FocusStatsDto,
} from '@adhd-sec-brain/shared';

export const TEMP_ID_PREFIX = 'temp-';
export const MAX_VISIBLE_TOASTS = 3;

let tempCounter = 0;

export function createTempId(prefix: string): string {
  tempCounter += 1;
  return `${TEMP_ID_PREFIX}${prefix}-${Date.now()}-${tempCounter}`;
}

export function isTempId(id: string | null | undefined): boolean {
  return typeof id === 'string' && id.startsWith(TEMP_ID_PREFIX);
}

export interface WorkspaceSnapshot {
  board: CockpitBoardDto;
  focusStats: FocusStatsDto;
}

export interface OptimisticToastItem {
  id: string;
  message: string;
  variant: 'info' | 'error';
  undo?: () => Promise<void>;
  action?: {
    label: string;
    run: () => Promise<void>;
  };
  retry?: () => Promise<void>;
}

export interface OptimisticViewState {
  board: CockpitBoardDto | null;
  focusStats: FocusStatsDto | null;
  toasts: OptimisticToastItem[];
  pendingCount: number;
}

export interface PendingMutation {
  id: string;
  apply: (snapshot: WorkspaceSnapshot) => WorkspaceSnapshot;
}

export interface RunOptimisticOptions<T> {
  apply: (snapshot: WorkspaceSnapshot) => WorkspaceSnapshot;
  request: () => Promise<T>;
  reconcile?: (snapshot: WorkspaceSnapshot, result: T) => WorkspaceSnapshot;
  onSuccess?: (result: T, snapshot: WorkspaceSnapshot | null) => void;
  onRollback?: (error: unknown, confirmed: WorkspaceSnapshot | null) => void;
  errorMessage: string;
  retryable?: boolean;
  backgroundRefresh?: () => void | Promise<void>;
}

export interface RunSessionMutationOptions {
  sessionId: string;
  apply: (snapshot: WorkspaceSnapshot, resolvedSessionId: string) => WorkspaceSnapshot;
  request: (resolvedSessionId: string) => Promise<FocusSessionDto>;
  reconcile: (snapshot: WorkspaceSnapshot, session: FocusSessionDto) => WorkspaceSnapshot;
  onSuccess?: (session: FocusSessionDto) => void;
  onRollback?: (error: unknown, confirmed: WorkspaceSnapshot | null) => void;
  errorMessage: string;
  backgroundRefresh?: () => void | Promise<void>;
}

export interface StartSessionOptimisticOptions {
  tempSessionId: string;
  apply: (snapshot: WorkspaceSnapshot) => WorkspaceSnapshot;
  request: () => Promise<FocusSessionDto>;
  reconcile: (snapshot: WorkspaceSnapshot, session: FocusSessionDto) => WorkspaceSnapshot;
  onSuccess?: (session: FocusSessionDto) => void;
  onRollback?: (error: unknown, confirmed: WorkspaceSnapshot | null) => void;
  errorMessage: string;
  backgroundRefresh?: () => void | Promise<void>;
}

function replay(
  base: WorkspaceSnapshot | null,
  pending: PendingMutation[],
): WorkspaceSnapshot | null {
  if (!base) return null;
  let current = base;
  for (const mutation of pending) {
    current = mutation.apply(current);
  }
  return current;
}

function isNotFoundError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const maybeStatus = (err as { status?: unknown }).status;
  if (maybeStatus === 404) return true;
  const message = (err as { message?: unknown }).message;
  return typeof message === 'string' && message.toLowerCase().includes('not found');
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  return fallback;
}

let mutationCounter = 0;
let toastCounter = 0;

export class OptimisticWorkspaceEngine {
  private confirmed: WorkspaceSnapshot | null = null;
  private pending: PendingMutation[] = [];
  private display: WorkspaceSnapshot | null = null;
  private toasts: OptimisticToastItem[] = [];
  private syncEpoch = 0;
  private generation = 0;
  private listeners = new Set<() => void>();
  private snapshotCache: OptimisticViewState = {
    board: null,
    focusStats: null,
    toasts: [],
    pendingCount: 0,
  };

  private inFlightSessionStart: Promise<FocusSessionDto | null> | null = null;
  private sessionActionChain: Promise<void> = Promise.resolve();
  private tempSessionMap = new Map<string, string>();
  private failedTempSessionIds = new Set<string>();
  private readonly onNotFoundRefresh?: () => void | Promise<void>;

  constructor(opts?: { onNotFoundRefresh?: () => void | Promise<void> }) {
    this.onNotFoundRefresh = opts?.onNotFoundRefresh;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): OptimisticViewState => this.snapshotCache;

  getConfirmed(): WorkspaceSnapshot | null {
    return this.confirmed;
  }

  getDisplay(): WorkspaceSnapshot | null {
    return this.display;
  }

  hydrate(snapshot: WorkspaceSnapshot): void {
    this.confirmed = snapshot;
    this.recompute();
  }

  beginSync(): number {
    return this.syncEpoch;
  }

  commitSync(
    snapshot: WorkspaceSnapshot,
    startedEpoch: number,
    force = false,
  ): boolean {
    if (!force && startedEpoch < this.syncEpoch) {
      return false;
    }
    this.syncEpoch += 1;
    this.confirmed = snapshot;
    this.recompute();
    return true;
  }

  applyConfirmedUpdate(
    updater: (snapshot: WorkspaceSnapshot) => WorkspaceSnapshot,
  ): void {
    if (!this.confirmed) return;
    this.syncEpoch += 1;
    this.confirmed = updater(this.confirmed);
    this.recompute();
  }

  pushToast(toast: Omit<OptimisticToastItem, 'id'>): string {
    if (toast.variant === 'error') {
      const last = this.toasts[this.toasts.length - 1];
      if (last && last.variant === 'error' && last.message === toast.message) {
        return last.id;
      }
    }
    toastCounter += 1;
    const id = `toast-${Date.now()}-${toastCounter}`;
    const next: OptimisticToastItem = { id, ...toast };
    this.toasts = [...this.toasts, next].slice(-MAX_VISIBLE_TOASTS);
    this.refreshViewCache();
    this.emit();
    return id;
  }

  dismissToast(toastId: string): void {
    const next = this.toasts.filter((t) => t.id !== toastId);
    if (next.length === this.toasts.length) return;
    this.toasts = next;
    this.refreshViewCache();
    this.emit();
  }

  clear(): void {
    this.confirmed = null;
    this.pending = [];
    this.display = null;
    this.toasts = [];
    this.syncEpoch += 1;
    this.generation += 1;
    this.inFlightSessionStart = null;
    this.tempSessionMap.clear();
    this.failedTempSessionIds.clear();
    this.refreshViewCache();
    this.emit();
  }

  async runOptimistic<T>(
    options: RunOptimisticOptions<T>,
  ): Promise<{ ok: true; value: T } | { ok: false; error: unknown }> {
    mutationCounter += 1;
    const mutationId = `mut-${mutationCounter}`;
    this.syncEpoch += 1;

    this.pending = [...this.pending, { id: mutationId, apply: options.apply }];
    this.recompute();

    try {
      const result = await options.request();
      this.pending = this.pending.filter((m) => m.id !== mutationId);
      if (this.confirmed) {
        this.confirmed = options.reconcile
          ? options.reconcile(this.confirmed, result)
          : options.apply(this.confirmed);
      }
      this.syncEpoch += 1;
      this.recompute();
      options.onSuccess?.(result, this.display);
      if (options.backgroundRefresh) {
        void Promise.resolve(options.backgroundRefresh()).catch(() => undefined);
      }
      return { ok: true, value: result };
    } catch (error) {
      this.pending = this.pending.filter((m) => m.id !== mutationId);
      this.recompute();
      options.onRollback?.(error, this.confirmed);

      if (isNotFoundError(error)) {
        this.pushToast({
          message: 'تم تحديث القائمة لأن هذا العنصر لم يعد موجوداً.',
          variant: 'error',
        });
        const refresh = options.backgroundRefresh ?? this.onNotFoundRefresh;
        if (refresh) {
          void Promise.resolve(refresh()).catch(() => undefined);
        }
      } else {
        const retryable = options.retryable !== false;
        this.pushToast({
          message: extractErrorMessage(error, options.errorMessage),
          variant: 'error',
          retry: retryable
            ? async () => {
                await this.runOptimistic(options);
              }
            : undefined,
        });
      }

      return { ok: false, error };
    }
  }

  async startSessionOptimistic(
    options: StartSessionOptimisticOptions,
  ): Promise<{ ok: true; value: FocusSessionDto } | { ok: false; error: unknown }> {
    mutationCounter += 1;
    const mutationId = `mut-${mutationCounter}`;
    this.syncEpoch += 1;
    this.failedTempSessionIds.delete(options.tempSessionId);

    this.pending = [...this.pending, { id: mutationId, apply: options.apply }];
    this.recompute();

    let startPromise: Promise<FocusSessionDto | null> | null = null;
    startPromise = (async (): Promise<FocusSessionDto | null> => {
      try {
        const session = await options.request();
        this.tempSessionMap.set(options.tempSessionId, session.id);
        this.pending = this.pending.filter((m) => m.id !== mutationId);
        if (this.confirmed) {
          this.confirmed = options.reconcile(this.confirmed, session);
        }
        this.syncEpoch += 1;
        this.recompute();
        options.onSuccess?.(session);
        if (options.backgroundRefresh) {
          void Promise.resolve(options.backgroundRefresh()).catch(() => undefined);
        }
        return session;
      } catch (error) {
        this.failedTempSessionIds.add(options.tempSessionId);
        this.pending = this.pending.filter((m) => m.id !== mutationId);
        this.recompute();
        options.onRollback?.(error, this.confirmed);
        this.pushToast({
          message: extractErrorMessage(error, options.errorMessage),
          variant: 'error',
          retry: async () => {
            await this.startSessionOptimistic(options);
          },
        });
        return null;
      } finally {
        if (this.inFlightSessionStart === startPromise) {
          this.inFlightSessionStart = null;
        }
      }
    })();

    this.inFlightSessionStart = startPromise;
    const session = await startPromise;
    if (!session) {
      return { ok: false, error: new Error(options.errorMessage) };
    }
    return { ok: true, value: session };
  }

  async runSessionMutation(
    options: RunSessionMutationOptions,
  ): Promise<{ ok: true; value: FocusSessionDto } | { ok: false; error: unknown }> {
    mutationCounter += 1;
    const mutationId = `mut-${mutationCounter}`;
    this.syncEpoch += 1;

    const initialId = options.sessionId;
    const gen = this.generation;
    this.pending = [
      ...this.pending,
      {
        id: mutationId,
        apply: (snap) => options.apply(snap, initialId),
      },
    ];
    this.recompute();

    const prevChain = this.sessionActionChain;
    let releaseChain!: () => void;
    this.sessionActionChain = new Promise<void>((resolve) => {
      releaseChain = resolve;
    });

    try {
      await prevChain;
      if (gen !== this.generation) {
        return { ok: false, error: new Error('تم إلغاء الإجراء بعد تسجيل الخروج.') };
      }

      let resolvedId = initialId;
      if (isTempId(initialId)) {
        const mapped = this.tempSessionMap.get(initialId);
        if (mapped) {
          resolvedId = mapped;
        } else if (this.inFlightSessionStart) {
          const started = await this.inFlightSessionStart;
          if (gen !== this.generation) {
            return { ok: false, error: new Error('تم إلغاء الإجراء بعد تسجيل الخروج.') };
          }
          if (!started) {
            this.pending = this.pending.filter((m) => m.id !== mutationId);
            this.recompute();
            const abortedErr = new Error('تعذر بدء الجلسة، تم التراجع عن الإجراء.');
            options.onRollback?.(abortedErr, this.confirmed);
            return { ok: false, error: abortedErr };
          }
          resolvedId = this.tempSessionMap.get(initialId) ?? started.id;
        } else if (this.failedTempSessionIds.has(initialId)) {
          this.pending = this.pending.filter((m) => m.id !== mutationId);
          this.recompute();
          const abortedErr = new Error('تعذر بدء الجلسة، تم التراجع عن الإجراء.');
          options.onRollback?.(abortedErr, this.confirmed);
          return { ok: false, error: abortedErr };
        }
      }

      try {
        const result = await options.request(resolvedId);
        this.pending = this.pending.filter((m) => m.id !== mutationId);
        if (this.confirmed) {
          this.confirmed = options.reconcile(this.confirmed, result);
        }
        this.syncEpoch += 1;
        this.recompute();
        options.onSuccess?.(result);
        if (options.backgroundRefresh) {
          void Promise.resolve(options.backgroundRefresh()).catch(() => undefined);
        }
        return { ok: true, value: result };
      } catch (error) {
        this.pending = this.pending.filter((m) => m.id !== mutationId);
        this.recompute();
        options.onRollback?.(error, this.confirmed);
        if (isNotFoundError(error)) {
          this.pushToast({
            message: 'انتهت هذه الجلسة مسبقاً وتم تحديث الحالة.',
            variant: 'error',
          });
          const refresh = options.backgroundRefresh ?? this.onNotFoundRefresh;
          if (refresh) {
            void Promise.resolve(refresh()).catch(() => undefined);
          }
        } else {
          this.pushToast({
            message: extractErrorMessage(error, options.errorMessage),
            variant: 'error',
            retry: async () => {
              await this.runSessionMutation({
                ...options,
                sessionId: resolvedId,
              });
            },
          });
        }
        return { ok: false, error };
      }
    } finally {
      releaseChain();
    }
  }

  private recompute(): void {
    this.display = replay(this.confirmed, this.pending);
    this.refreshViewCache();
    this.emit();
  }

  private refreshViewCache(): void {
    this.snapshotCache = {
      board: this.display?.board ?? null,
      focusStats: this.display?.focusStats ?? null,
      toasts: this.toasts,
      pendingCount: this.pending.length,
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export type { FocusSessionStatus };
