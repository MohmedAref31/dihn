const CACHE_NAME = 'dihn-shell-v3';
const OFFLINE_URL = '/offline.html';
const FOCUS_NOTIFICATION_TAG = 'dihn-focus-session';

const SW_AUTH_DB_NAME = 'dihn-sw-bridge';
const SW_AUTH_STORE = 'config';
const SW_AUTH_KEY = 'auth';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.add(OFFLINE_URL)),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;

  event.respondWith(
    fetch(event.request).catch(async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(OFFLINE_URL);
      return cached || Response.error();
    }),
  );
});

function openAuthDb() {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(SW_AUTH_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SW_AUTH_STORE)) {
          db.createObjectStore(SW_AUTH_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readAuthConfig() {
  const db = await openAuthDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SW_AUTH_STORE, 'readonly');
      const req = tx.objectStore(SW_AUTH_STORE).get(SW_AUTH_KEY);
      req.onsuccess = () => {
        db.close();
        const val = req.result;
        if (val && typeof val.token === 'string' && typeof val.apiBase === 'string') {
          resolve(val);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      resolve(null);
    }
  });
}

async function clearAuthConfig() {
  const db = await openAuthDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SW_AUTH_STORE, 'readwrite');
      tx.objectStore(SW_AUTH_STORE).delete(SW_AUTH_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      resolve();
    }
  });
}

function formatArabicClock(ms) {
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

function buildUpdatedNotificationOptions(session, prevData) {
  const nowMs = Date.now();
  const isPaused = session.status === 'PAUSED';
  const startMs = new Date(session.startedAt).getTime();
  const endMs = isPaused && session.pausedAt ? new Date(session.pausedAt).getTime() : nowMs;
  const elapsedSec = Math.max(
    0,
    Math.floor((endMs - startMs) / 1000) - (session.totalPausedSeconds || 0),
  );
  const elapsedMins = Math.max(0, Math.floor(elapsedSec / 60));

  let body;
  if (isPaused) {
    body = `متوقفة مؤقتاً • أنجزت ${elapsedMins} د`;
  } else if (
    session.mode !== 'OPEN' &&
    typeof session.plannedSeconds === 'number' &&
    session.plannedSeconds > 0
  ) {
    const remainingSec = Math.max(0, session.plannedSeconds - elapsedSec);
    if (remainingSec === 0) {
      body = 'انتهى الوقت المخطط. افتح ذِهن لإغلاق الجلسة أو المتابعة.';
    } else {
      const remainingMins = Math.max(1, Math.ceil(remainingSec / 60));
      const endLabel = formatArabicClock(nowMs + remainingSec * 1000);
      body = `متبقٍ ${remainingMins} د • ينتهي ${endLabel}`;
    }
  } else {
    body = `جلسة مفتوحة • مضى ${elapsedMins} د`;
  }

  return {
    title: session.taskTitle || prevData.taskTitle || 'جلسة تركيز حرة',
    options: {
      tag: FOCUS_NOTIFICATION_TAG,
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-72.png',
      silent: true,
      renotify: false,
      requireInteraction: !isPaused,
      actions: [
        isPaused
          ? { action: 'resume', title: 'استئناف' }
          : { action: 'pause', title: 'إيقاف مؤقت' },
        { action: 'finish', title: 'إنهاء' },
      ],
      data: {
        ...prevData,
        sessionId: session.id,
        status: session.status,
        taskTitle: session.taskTitle ?? prevData.taskTitle ?? null,
        goalTitle: session.goalTitle ?? prevData.goalTitle ?? null,
        mode: session.mode,
        plannedSeconds: session.plannedSeconds,
        startedAt: session.startedAt,
        pausedAt: session.pausedAt,
        totalPausedSeconds: session.totalPausedSeconds,
        url: prevData.url || '/app?focus=1',
      },
    },
  };
}

async function broadcastToClients(allClients, message) {
  for (const client of allClients) {
    try {
      client.postMessage(message);
    } catch {
      // ignore closed clients
    }
  }
}

function isSafeSessionId(id) {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(id);
}

function isSafeApiBase(raw) {
  if (typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw);
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}

function sanitizeTargetUrl(raw) {
  if (typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//')) {
    return raw;
  }
  return '/app';
}

self.addEventListener('notificationclick', (event) => {
  const action = event.action || '';
  const data = (event.notification && event.notification.data) || {};
  const sessionId = data.sessionId;
  const targetUrl = sanitizeTargetUrl(data.url);

  if (!action) {
    event.notification.close();
    event.waitUntil(
      self.clients
        .matchAll({ type: 'window', includeUncontrolled: true })
        .then((allClients) => {
          for (const client of allClients) {
            if (typeof client.focus === 'function') {
              return client.focus();
            }
          }
          if (typeof self.clients.openWindow === 'function') {
            return self.clients.openWindow(targetUrl);
          }
          return undefined;
        }),
    );
    return;
  }

  if (
    !isSafeSessionId(sessionId) ||
    (action !== 'pause' && action !== 'resume' && action !== 'finish')
  ) {
    return;
  }

  event.waitUntil(
    (async () => {
      const allClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      const visibleClient = allClients.find(
        (c) => c.visibilityState === 'visible',
      );

      if (visibleClient) {
        if (action === 'finish') {
          event.notification.close();
        }
        visibleClient.postMessage({
          type: 'DIHN_FOCUS_SW_ACTION',
          action,
          sessionId,
        });
        return;
      }

      const auth = await readAuthConfig();
      if (!auth || !auth.token || !isSafeApiBase(auth.apiBase)) {
        event.notification.close();
        return;
      }

      const endpoint = `${auth.apiBase.replace(/\/$/, '')}/focus/sessions/${encodeURIComponent(sessionId)}/${action}`;
      let response;
      try {
        response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${auth.token}`,
            'x-timezone': auth.timezone || 'Africa/Cairo',
          },
          body: action === 'finish' ? JSON.stringify({}) : undefined,
        });
      } catch {
        return;
      }

      if (response.status === 401) {
        await clearAuthConfig();
        event.notification.close();
        await broadcastToClients(allClients, {
          type: 'DIHN_FOCUS_SW_AUTH_EXPIRED',
        });
        return;
      }

      if (!response.ok) {
        return;
      }

      if (action === 'finish') {
        event.notification.close();
        await broadcastToClients(allClients, {
          type: 'DIHN_FOCUS_SW_SYNC_REQUIRED',
          sessionId,
          action: 'finish',
        });
        return;
      }

      let updatedSession = null;
      try {
        updatedSession = await response.json();
      } catch {
        updatedSession = null;
      }

      if (updatedSession && updatedSession.id) {
        const next = buildUpdatedNotificationOptions(updatedSession, data);
        await self.registration.showNotification(next.title, next.options);
      }

      await broadcastToClients(allClients, {
        type: 'DIHN_FOCUS_SW_SYNC_REQUIRED',
        sessionId,
        action,
        session: updatedSession,
      });
    })(),
  );
});

self.addEventListener('notificationclose', (event) => {
  const data = (event.notification && event.notification.data) || {};
  const sessionId = data.sessionId;
  if (!sessionId) return;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((allClients) =>
        broadcastToClients(allClients, {
          type: 'DIHN_FOCUS_NOTIFICATION_CLOSED',
          sessionId,
        }),
      ),
  );
});
