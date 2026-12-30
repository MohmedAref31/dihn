import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import test from 'node:test';
import * as vm from 'node:vm';
import {
  FocusSessionMode,
  FocusSessionStatus,
  type FocusSessionDto,
} from '@adhd-sec-brain/shared';
import {
  FOCUS_NOTIFICATION_TAG,
  FocusNotificationController,
  type MediaSessionLike,
  type NotificationLike,
  type RegistrationLike,
  type SwNotificationPayload,
} from '../src/lib/focus-notification-controller';

const webRoot = path.resolve(__dirname, '..', '..', '..');
const publicDir = path.join(webRoot, 'public');

function makeSession(overrides: Partial<FocusSessionDto> = {}): FocusSessionDto {
  return {
    id: overrides.id ?? 'sess-100',
    taskId: overrides.taskId ?? 'task-1',
    taskTitle: overrides.taskTitle === undefined ? 'كتابة الملخص' : overrides.taskTitle,
    goalId: overrides.goalId ?? 'goal-1',
    goalTitle: overrides.goalTitle === undefined ? 'إطلاق المشروع' : overrides.goalTitle,
    mode: overrides.mode ?? FocusSessionMode.TIMED,
    status: overrides.status ?? FocusSessionStatus.ACTIVE,
    plannedSeconds: overrides.plannedSeconds === undefined ? 1500 : overrides.plannedSeconds,
    actualSeconds: overrides.actualSeconds ?? 0,
    totalPausedSeconds: overrides.totalPausedSeconds ?? 0,
    startedAt: overrides.startedAt ?? '2026-12-20T12:00:00.000Z',
    pausedAt: overrides.pausedAt ?? null,
    endedAt: overrides.endedAt ?? null,
    targetEndAt: overrides.targetEndAt ?? null,
    anchorLabel: overrides.anchorLabel ?? null,
    needsDurationConfirm: overrides.needsDurationConfirm ?? false,
  };
}

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(buf.subarray(0, 8).equals(sig), true, `${filePath} invalid PNG signature`);
  assert.equal(buf.subarray(12, 16).toString('ascii'), 'IHDR');
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

test('Slice 1: manifest.webmanifest references valid generated PNG icons and monochrome badge', () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(publicDir, 'manifest.webmanifest'), 'utf8'),
  ) as { start_url?: string; icons: Array<{ src: string; sizes: string; type: string }> };

  assert.equal(manifest.start_url, '/app');

  const icon192 = manifest.icons.find((i) => i.src === '/icons/icon-192.png');
  const icon512 = manifest.icons.find((i) => i.src === '/icons/icon-512.png');
  assert.ok(icon192, 'manifest missing 192x192 PNG icon');
  assert.ok(icon512, 'manifest missing 512x512 PNG icon');

  assert.deepEqual(readPngDimensions(path.join(publicDir, 'icons', 'icon-192.png')), {
    width: 192,
    height: 192,
  });
  assert.deepEqual(readPngDimensions(path.join(publicDir, 'icons', 'icon-512.png')), {
    width: 512,
    height: 512,
  });
  assert.deepEqual(readPngDimensions(path.join(publicDir, 'icons', 'badge-72.png')), {
    width: 72,
    height: 72,
  });
});

function createHarness(opts?: {
  mobile?: boolean;
  permission?: NotificationPermission | 'unsupported';
  nowMs?: number;
}) {
  const shown: Array<{ title: string; options: SwNotificationPayload }> = [];
  const closed: NotificationLike[] = [];
  const mediaHandlers = new Map<'play' | 'pause', (() => void) | null>();
  const positionStates: Array<{
    duration: number;
    playbackRate?: number;
    position: number;
  }> = [];

  const registration: RegistrationLike = {
    showNotification: async (title, options) => {
      shown.push({ title, options });
    },
    getNotifications: async () => [
      {
        tag: FOCUS_NOTIFICATION_TAG,
        close: () => {
          closed.push({ tag: FOCUS_NOTIFICATION_TAG, close: () => undefined });
        },
      },
    ],
  };

  const mediaSession: MediaSessionLike = {
    metadata: null,
    playbackState: 'none',
    setActionHandler: (action, handler) => {
      mediaHandlers.set(action, handler);
    },
    setPositionState: (state) => {
      positionStates.push(state);
    },
  };

  let currentNow = opts?.nowMs ?? Date.parse('2026-12-20T12:05:00.000Z');
  const controller = new FocusNotificationController({
    isMobileOrStandalone: () => opts?.mobile ?? true,
    getRegistration: async () => registration,
    getMediaSession: () => mediaSession,
    getPermission: () => opts?.permission ?? 'granted',
    createMetadata: (meta) => meta,
    now: () => currentNow,
  });

  return {
    controller,
    shown,
    closed,
    mediaSession,
    mediaHandlers,
    positionStates,
    setNow: (ms: number) => {
      currentNow = ms;
    },
  };
}

test('Slice 2: mobile-only persistent SW notification creation, free session fallback, and cleanup', async () => {
  // Desktop stays quiet
  const desktop = createHarness({ mobile: false });
  await desktop.controller.sync({
    session: makeSession(),
    soundscapePlaying: false,
    notificationsEnabled: true,
    onPauseSession: () => undefined,
    onResumeSession: () => undefined,
  });
  assert.equal(desktop.shown.length, 0);

  // Mobile posts silent Arabic notification with pause + finish actions
  const mobile = createHarness({ mobile: true });
  await mobile.controller.sync({
    session: makeSession(),
    soundscapePlaying: false,
    notificationsEnabled: true,
    onPauseSession: () => undefined,
    onResumeSession: () => undefined,
  });
  assert.equal(mobile.shown.length, 1);
  assert.equal(mobile.shown[0].title, 'كتابة الملخص');
  assert.equal(mobile.shown[0].options.tag, FOCUS_NOTIFICATION_TAG);
  assert.equal(mobile.shown[0].options.silent, true);
  assert.equal(mobile.shown[0].options.renotify, false);
  assert.deepEqual(
    mobile.shown[0].options.actions.map((a) => a.action),
    ['pause', 'finish'],
  );

  // Free session fallback title
  await mobile.controller.sync({
    session: makeSession({ id: 'sess-free', taskTitle: null, mode: FocusSessionMode.OPEN, plannedSeconds: null }),
    soundscapePlaying: false,
    notificationsEnabled: true,
    onPauseSession: () => undefined,
    onResumeSession: () => undefined,
  });
  assert.equal(mobile.shown[1].title, 'جلسة تركيز حرة');

  // Session ended closes notification
  await mobile.controller.sync({
    session: null,
    soundscapePlaying: false,
    notificationsEnabled: true,
    onPauseSession: () => undefined,
    onResumeSession: () => undefined,
  });
  assert.equal(mobile.closed.length, 1);
});

test('Slice 3: manual swipe-dismissal suppresses periodic ticks until explicit state transition', async () => {
  const h = createHarness({ mobile: true });
  const active = makeSession();

  await h.controller.sync({
    session: active,
    soundscapePlaying: false,
    notificationsEnabled: true,
    onPauseSession: () => undefined,
    onResumeSession: () => undefined,
  });
  assert.equal(h.shown.length, 1);

  h.controller.markDismissed(active.id);
  h.setNow(Date.parse('2026-12-20T12:06:00.000Z'));
  await h.controller.sync(
    {
      session: active,
      soundscapePlaying: false,
      notificationsEnabled: true,
      onPauseSession: () => undefined,
      onResumeSession: () => undefined,
    },
    true,
  );
  assert.equal(h.shown.length, 1, 'Periodic tick must stay suppressed after manual dismissal');

  // Explicit state transition (PAUSED) re-posts notification with resume action
  await h.controller.sync({
    session: makeSession({
      status: FocusSessionStatus.PAUSED,
      pausedAt: '2026-12-20T12:06:00.000Z',
    }),
    soundscapePlaying: false,
    notificationsEnabled: true,
    onPauseSession: () => undefined,
    onResumeSession: () => undefined,
  });
  assert.equal(h.shown.length, 2);
  assert.equal(h.shown[1].options.actions[0].action, 'resume');
});

test('Slice 4: Media Session activates only when soundscape plays and controls entire Focus Session', async () => {
  const h = createHarness({ mobile: false });
  const pausedIds: string[] = [];
  const resumedIds: string[] = [];

  // Soundscape OFF -> Media Session inactive
  await h.controller.sync({
    session: makeSession(),
    soundscapePlaying: false,
    notificationsEnabled: true,
    onPauseSession: (id) => {
      pausedIds.push(id);
    },
    onResumeSession: (id) => {
      resumedIds.push(id);
    },
  });
  assert.equal(h.mediaSession.playbackState, 'none');
  assert.equal(h.mediaSession.metadata, null);

  // Soundscape ON -> Media Session active with clamped position state + Play/Pause handlers
  h.setNow(Date.parse('2026-12-20T12:40:00.000Z')); // past plannedSeconds to verify clamping
  await h.controller.sync({
    session: makeSession({ plannedSeconds: 1500 }),
    soundscapePlaying: true,
    notificationsEnabled: true,
    onPauseSession: (id) => {
      pausedIds.push(id);
    },
    onResumeSession: (id) => {
      resumedIds.push(id);
    },
  });
  assert.equal(h.mediaSession.playbackState, 'playing');
  const meta = h.mediaSession.metadata as { title?: string } | null;
  assert.equal(meta?.title, 'كتابة الملخص');
  assert.equal(h.positionStates[0]?.duration, 1500);
  assert.equal(h.positionStates[0]?.position, 1500);

  h.mediaHandlers.get('pause')?.();
  h.mediaHandlers.get('play')?.();
  assert.deepEqual(pausedIds, ['sess-100']);
  assert.deepEqual(resumedIds, ['sess-100']);

  // Soundscape stops -> clears Media Session
  await h.controller.sync({
    session: makeSession(),
    soundscapePlaying: false,
    notificationsEnabled: true,
    onPauseSession: (id) => {
      pausedIds.push(id);
    },
    onResumeSession: (id) => {
      resumedIds.push(id);
    },
  });
  assert.equal(h.mediaSession.playbackState, 'none');
  assert.equal(h.mediaHandlers.get('play'), null);
  assert.equal(h.mediaHandlers.get('pause'), null);
});

function createSwSandbox(opts: {
  authRecord?: { token: string; apiBase: string; timezone: string } | null;
  clients?: Array<{
    visibilityState: 'visible' | 'hidden';
    postMessage: (msg: unknown) => void;
    focus?: () => Promise<void>;
  }>;
  fetchImpl?: (url: string, init?: RequestInit) => Promise<Response>;
}) {
  const listeners = new Map<string, (event: unknown) => void>();
  const shownNotifications: Array<{ title: string; options: unknown }> = [];
  const openedUrls: string[] = [];
  let storedAuth = opts.authRecord ?? null;

  const indexedDB = {
    open: () => {
      const req: {
        result?: unknown;
        onupgradeneeded?: () => void;
        onsuccess?: () => void;
        onerror?: () => void;
      } = {};
      const db = {
        objectStoreNames: { contains: () => true },
        createObjectStore: () => undefined,
        close: () => undefined,
        transaction: () => {
          const tx: {
            oncomplete?: () => void;
            onerror?: () => void;
            objectStore: () => unknown;
          } = {
            objectStore: () => ({
              get: () => {
                const getReq: { result?: unknown; onsuccess?: () => void } = {};
                queueMicrotask(() => {
                  getReq.result = storedAuth;
                  getReq.onsuccess?.();
                });
                return getReq;
              },
              delete: () => {
                storedAuth = null;
                queueMicrotask(() => tx.oncomplete?.());
              },
            }),
          };
          return tx;
        },
      };
      req.result = db;
      queueMicrotask(() => req.onsuccess?.());
      return req;
    },
  };

  const self = {
    addEventListener: (type: string, handler: (event: unknown) => void) => {
      listeners.set(type, handler);
    },
    skipWaiting: () => undefined,
    clients: {
      claim: async () => undefined,
      matchAll: async () => opts.clients ?? [],
      openWindow: async (url: string) => {
        openedUrls.push(url);
      },
    },
    registration: {
      showNotification: async (title: string, options: unknown) => {
        shownNotifications.push({ title, options });
      },
    },
  };

  const swCode = fs.readFileSync(path.join(publicDir, 'sw.js'), 'utf8');
  const context = vm.createContext({
    self,
    indexedDB,
    fetch: opts.fetchImpl ?? (async () => new Response('{}', { status: 200 })),
    caches: {
      open: async () => ({ add: async () => undefined, match: async () => undefined }),
      keys: async () => [],
      delete: async () => true,
    },
    Response,
    URL,
    Date,
    console,
  });
  vm.runInContext(swCode, context, { filename: 'sw.js' });

  const dispatch = async (type: string, event: Record<string, unknown>) => {
    const waits: Promise<unknown>[] = [];
    const handler = listeners.get(type);
    assert.ok(handler, `sw.js missing listener for ${type}`);
    handler({
      ...event,
      waitUntil: (p: Promise<unknown>) => {
        waits.push(p);
      },
    });
    await Promise.all(waits);
  };

  return {
    dispatch,
    shownNotifications,
    openedUrls,
    getStoredAuth: () => storedAuth,
  };
}

test('Slice 5: sw.js executes headless pause/finish via IndexedDB, wipes on 401, forwards visible tab, and broadcasts notificationclose', async () => {
  // 1) Hidden tab + headless pause updates notification in-place & broadcasts sync
  const fetchCalls: Array<{ url: string; auth: string | null }> = [];
  const hiddenMessages: unknown[] = [];
  const sw1 = createSwSandbox({
    authRecord: {
      token: 'jwt-123',
      apiBase: 'https://api.dihn.test',
      timezone: 'Africa/Cairo',
    },
    clients: [
      {
        visibilityState: 'hidden',
        postMessage: (msg) => hiddenMessages.push(msg),
      },
    ],
    fetchImpl: async (url, init) => {
      const headers = new Headers(init?.headers);
      fetchCalls.push({ url, auth: headers.get('Authorization') });
      return new Response(
        JSON.stringify(makeSession({ status: FocusSessionStatus.PAUSED, pausedAt: '2026-12-20T12:05:00.000Z' })),
        { status: 200 },
      );
    },
  });

  let closedCount = 0;
  await sw1.dispatch('notificationclick', {
    action: 'pause',
    notification: {
      data: { sessionId: 'sess-100', taskTitle: 'كتابة الملخص', url: '/app?focus=1' },
      close: () => {
        closedCount += 1;
      },
    },
  });
  assert.equal(fetchCalls[0]?.url, 'https://api.dihn.test/focus/sessions/sess-100/pause');
  assert.equal(fetchCalls[0]?.auth, 'Bearer jwt-123');
  assert.equal(sw1.shownNotifications.length, 1);
  assert.equal(
    (sw1.shownNotifications[0].options as SwNotificationPayload).actions[0].action,
    'resume',
  );
  assert.equal((hiddenMessages[0] as { type: string }).type, 'DIHN_FOCUS_SW_SYNC_REQUIRED');

  // 2) Headless finish closes notification silently without opening window
  await sw1.dispatch('notificationclick', {
    action: 'finish',
    notification: {
      data: { sessionId: 'sess-100', url: '/app?focus=1' },
      close: () => {
        closedCount += 1;
      },
    },
  });
  assert.equal(closedCount, 1);
  assert.equal(sw1.openedUrls.length, 0);

  // 3) 401 wipes IndexedDB auth config and closes notification
  const sw401 = createSwSandbox({
    authRecord: {
      token: 'expired',
      apiBase: 'https://api.dihn.test',
      timezone: 'Africa/Cairo',
    },
    fetchImpl: async () => new Response('{}', { status: 401 }),
  });
  let closed401 = 0;
  await sw401.dispatch('notificationclick', {
    action: 'pause',
    notification: {
      data: { sessionId: 'sess-100' },
      close: () => {
        closed401 += 1;
      },
    },
  });
  assert.equal(sw401.getStoredAuth(), null);
  assert.equal(closed401, 1);

  // 4) Visible tab receives postMessage instead of direct SW fetch
  const visibleMessages: unknown[] = [];
  let visibleFetchCount = 0;
  const swVisible = createSwSandbox({
    clients: [
      {
        visibilityState: 'visible',
        postMessage: (msg) => visibleMessages.push(msg),
      },
    ],
    fetchImpl: async () => {
      visibleFetchCount += 1;
      return new Response('{}', { status: 200 });
    },
  });
  await swVisible.dispatch('notificationclick', {
    action: 'resume',
    notification: {
      data: { sessionId: 'sess-100' },
      close: () => undefined,
    },
  });
  assert.equal(visibleFetchCount, 0);
  assert.deepEqual(JSON.parse(JSON.stringify(visibleMessages[0])), {
    type: 'DIHN_FOCUS_SW_ACTION',
    action: 'resume',
    sessionId: 'sess-100',
  });

  // 5) Body click opens window when no clients exist
  await sw401.dispatch('notificationclick', {
    action: '',
    notification: {
      data: { sessionId: 'sess-100', url: '/app?focus=1' },
      close: () => undefined,
    },
  });
  assert.deepEqual(sw401.openedUrls, ['/app?focus=1']);

  // 6) notificationclose broadcasts DIHN_FOCUS_NOTIFICATION_CLOSED
  await swVisible.dispatch('notificationclose', {
    notification: { data: { sessionId: 'sess-100' } },
  });
  assert.deepEqual(JSON.parse(JSON.stringify(visibleMessages[1])), {
    type: 'DIHN_FOCUS_NOTIFICATION_CLOSED',
    sessionId: 'sess-100',
  });
});

test('Regression: Media Session stays paused with play handler intact after pausing session with soundscape', async () => {
  const h = createHarness({ mobile: false });
  const pausedIds: string[] = [];
  const resumedIds: string[] = [];

  // Active session with soundscape playing
  await h.controller.sync({
    session: makeSession({ status: FocusSessionStatus.ACTIVE }),
    soundscapePlaying: true,
    notificationsEnabled: true,
    onPauseSession: (id) => {
      pausedIds.push(id);
    },
    onResumeSession: (id) => {
      resumedIds.push(id);
    },
  });
  assert.equal(h.mediaSession.playbackState, 'playing');

  // Session pauses (which stops soundscape) -> Media Session stays paused with play handler!
  await h.controller.sync({
    session: makeSession({
      status: FocusSessionStatus.PAUSED,
      pausedAt: '2026-12-20T12:05:00.000Z',
    }),
    soundscapePlaying: false,
    notificationsEnabled: true,
    onPauseSession: (id) => {
      pausedIds.push(id);
    },
    onResumeSession: (id) => {
      resumedIds.push(id);
    },
  });
  assert.equal(h.mediaSession.playbackState, 'paused');
  assert.ok(h.mediaHandlers.get('play'), 'Play handler must remain registered while paused');
  h.mediaHandlers.get('play')?.();
  assert.deepEqual(resumedIds, ['sess-100']);

  // Session ends -> Media Session clears completely
  await h.controller.sync({
    session: null,
    soundscapePlaying: false,
    notificationsEnabled: true,
    onPauseSession: (id) => {
      pausedIds.push(id);
    },
    onResumeSession: (id) => {
      resumedIds.push(id);
    },
  });
  assert.equal(h.mediaSession.playbackState, 'none');
  assert.equal(h.mediaHandlers.get('play'), null);
});

test('Regression: sw.js resume notification update includes expected end time (ينتهي)', async () => {
  const sw = createSwSandbox({
    authRecord: {
      token: 'jwt-abc',
      apiBase: 'https://api.dihn.test',
      timezone: 'Africa/Cairo',
    },
    clients: [],
    fetchImpl: async () =>
      new Response(
        JSON.stringify(
          makeSession({
            status: FocusSessionStatus.ACTIVE,
            startedAt: new Date(Date.now() - 60_000).toISOString(),
            plannedSeconds: 1500,
          }),
        ),
        { status: 200 },
      ),
  });

  await sw.dispatch('notificationclick', {
    action: 'resume',
    notification: {
      data: { sessionId: 'sess-100', taskTitle: 'كتابة الملخص', url: '/app?focus=1' },
      close: () => undefined,
    },
  });
  assert.equal(sw.shownNotifications.length, 1);
  const body = (sw.shownNotifications[0].options as SwNotificationPayload).body;
  assert.match(body, /ينتهي/);
});

test('Security: sw.js rejects path-traversal sessionId, sanitizes external openWindow URL, and broadcasts auth expiry on 401', async () => {
  let fetchCalled = 0;
  const messages: unknown[] = [];
  const sw = createSwSandbox({
    authRecord: {
      token: 'jwt-sec',
      apiBase: 'https://api.dihn.test',
      timezone: 'Africa/Cairo',
    },
    clients: [
      {
        visibilityState: 'hidden',
        postMessage: (msg) => messages.push(msg),
      },
    ],
    fetchImpl: async () => {
      fetchCalled += 1;
      return new Response('{}', { status: 401 });
    },
  });

  // Path traversal sessionId must be ignored without fetching
  await sw.dispatch('notificationclick', {
    action: 'pause',
    notification: {
      data: { sessionId: '../admin/delete', url: '/app?focus=1' },
      close: () => undefined,
    },
  });
  assert.equal(fetchCalled, 0);

  // External openWindow URL falls back to '/app'
  const swOpen = createSwSandbox({ clients: [] });
  await swOpen.dispatch('notificationclick', {
    action: '',
    notification: {
      data: { sessionId: 'sess-100', url: 'https://evil.example/phish' },
      close: () => undefined,
    },
  });
  assert.deepEqual(swOpen.openedUrls, ['/app']);

  // Valid sessionId hitting 401 clears IDB and notifies clients
  await sw.dispatch('notificationclick', {
    action: 'pause',
    notification: {
      data: { sessionId: 'sess-100', url: '/app?focus=1' },
      close: () => undefined,
    },
  });
  assert.equal(fetchCalled, 1);
  assert.equal(sw.getStoredAuth(), null);
  assert.deepEqual(JSON.parse(JSON.stringify(messages[0])), {
    type: 'DIHN_FOCUS_SW_AUTH_EXPIRED',
  });
});

test('Regression: FocusNotificationController skips SW notification for temp session IDs', async () => {
  const h = createHarness({ mobile: true });
  await h.controller.sync({
    session: makeSession({ id: 'temp-session-123' }),
    soundscapePlaying: false,
    notificationsEnabled: true,
    onPauseSession: () => undefined,
    onResumeSession: () => undefined,
  });
  assert.equal(h.shown.length, 0);

  await h.controller.sync({
    session: makeSession({ id: 'uuid-real-123' }),
    soundscapePlaying: false,
    notificationsEnabled: true,
    onPauseSession: () => undefined,
    onResumeSession: () => undefined,
  });
  assert.equal(h.shown.length, 1);
});

test('Prayer Anchor notification shows wall-clock anchor label and remaining minutes', async () => {
  const nowMs = Date.parse('2026-12-20T12:05:00.000Z');
  const h = createHarness({ mobile: true, nowMs });
  await h.controller.sync({
    session: makeSession({
      id: 'uuid-prayer-1',
      plannedSeconds: 1800,
      targetEndAt: '2026-12-20T12:30:00.000Z',
      anchorLabel: 'صلاة العصر',
    }),
    soundscapePlaying: false,
    notificationsEnabled: true,
    onPauseSession: () => undefined,
    onResumeSession: () => undefined,
  });
  assert.equal(h.shown.length, 1);
  assert.match(h.shown[0].options.body, /صلاة العصر/);
  assert.match(h.shown[0].options.body, /25 د/);
});
