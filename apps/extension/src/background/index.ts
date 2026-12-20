import {
  FocusSessionMode,
  FocusSessionStatus,
  MemoryNoteKind,
  SoundscapeType,
} from '@adhd-sec-brain/shared';
import { extApi } from '../shared/api';
import { computeBadgeState } from '../shared/badge';
import { clampVolume } from '../shared/soundscape';
import { getExtConfig } from '../shared/storage';

const MENU_SAVE_MEMORY = 'dihn-save-memory';
const MENU_QUICK_TASK = 'dihn-quick-task';
const ALARM_SESSION_SYNC = 'dihn-session-sync';
const ALARM_SESSION_END = 'dihn-session-end';
const OFFSCREEN_PATH = 'offscreen.html';
const AUDIO_SESSION_KEY = 'dihn_audio_state';

interface StoredAudioState {
  playing: boolean;
  soundscape: SoundscapeType;
  volume: number;
  autoStarted: boolean;
}

const DEFAULT_AUDIO_STATE: StoredAudioState = {
  playing: false,
  soundscape: SoundscapeType.OFF,
  volume: 0.28,
  autoStarted: false,
};

let memoryAudioState: StoredAudioState = { ...DEFAULT_AUDIO_STATE };
let creatingOffscreen: Promise<void> | null = null;
let closeIdleTimer: ReturnType<typeof setTimeout> | null = null;
let lastNotifiedSessionKey = '';

function clearCloseIdleTimer(): void {
  if (closeIdleTimer !== null) {
    clearTimeout(closeIdleTimer);
    closeIdleTimer = null;
  }
}

async function getStoredAudioState(): Promise<StoredAudioState> {
  try {
    if (chrome.storage?.session) {
      const raw = await chrome.storage.session.get(AUDIO_SESSION_KEY);
      const val = raw?.[AUDIO_SESSION_KEY] as Partial<StoredAudioState> | undefined;
      if (val && typeof val.playing === 'boolean') {
        memoryAudioState = {
          playing: val.playing,
          soundscape: val.soundscape ?? SoundscapeType.OFF,
          volume: clampVolume(val.volume ?? 0.28),
          autoStarted: Boolean(val.autoStarted),
        };
      }
    }
  } catch {
    // Fallback to in-memory state
  }
  return memoryAudioState;
}

async function setStoredAudioState(next: StoredAudioState): Promise<StoredAudioState> {
  memoryAudioState = next;
  try {
    if (chrome.storage?.session) {
      await chrome.storage.session.set({ [AUDIO_SESSION_KEY]: next });
    }
  } catch {
    // Ignore session storage failures
  }
  return next;
}

async function hasOffscreenDocument(): Promise<boolean> {
  const offscreenUrl = chrome.runtime.getURL(OFFSCREEN_PATH);
  if (typeof chrome.runtime.getContexts === 'function') {
    const contexts = await chrome.runtime.getContexts({
      contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
      documentUrls: [offscreenUrl],
    });
    return contexts.length > 0;
  }
  return false;
}

async function ensureOffscreenDocument(): Promise<void> {
  clearCloseIdleTimer();
  if (await hasOffscreenDocument()) {
    return;
  }
  if (creatingOffscreen) {
    await creatingOffscreen;
    return;
  }
  creatingOffscreen = chrome.offscreen
    .createDocument({
      url: OFFSCREEN_PATH,
      reasons: [chrome.offscreen.Reason.AUDIO_PLAYBACK],
      justification:
        'تشغيل أصوات التركيز الهادئة وتنبيه انتهاء المؤقت في الخلفية.',
    })
    .finally(() => {
      creatingOffscreen = null;
    });
  await creatingOffscreen;
}

function sendToOffscreen<T>(payload: Record<string, unknown>): Promise<T | null> {
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage(
        { ...payload, target: 'offscreen' },
        (response: T | undefined) => {
          if (chrome.runtime.lastError) {
            resolve(null);
            return;
          }
          resolve(response ?? null);
        },
      );
    } catch {
      resolve(null);
    }
  });
}

function scheduleCloseOffscreenIfIdle(delayMs = 1500): void {
  clearCloseIdleTimer();
  closeIdleTimer = setTimeout(() => {
    closeIdleTimer = null;
    void (async () => {
      const state = await getStoredAudioState();
      if (state.playing) return;
      if (await hasOffscreenDocument()) {
        await chrome.offscreen.closeDocument().catch(() => undefined);
      }
    })();
  }, delayMs);
}

async function startBackgroundAudio(
  soundscape: SoundscapeType,
  volume: number,
  autoStarted: boolean,
): Promise<StoredAudioState> {
  if (soundscape === SoundscapeType.OFF) {
    return stopBackgroundAudio();
  }
  clearCloseIdleTimer();
  const safeVolume = clampVolume(volume);
  await ensureOffscreenDocument();
  const res = await sendToOffscreen<{
    playing?: boolean;
    soundscape?: SoundscapeType;
    volume?: number;
  }>({
    type: 'DIHN_OFFSCREEN_AUDIO_START',
    soundscape,
    volume: safeVolume,
  });

  const next: StoredAudioState = {
    playing: Boolean(res?.playing ?? true),
    soundscape: res?.playing ? (res.soundscape ?? soundscape) : SoundscapeType.OFF,
    volume: clampVolume(res?.volume ?? safeVolume),
    autoStarted,
  };
  await setStoredAudioState(next);
  if (!next.playing) {
    scheduleCloseOffscreenIfIdle(1500);
  }
  return next;
}

async function stopBackgroundAudio(): Promise<StoredAudioState> {
  const prev = await getStoredAudioState();
  if (await hasOffscreenDocument()) {
    await sendToOffscreen({ type: 'DIHN_OFFSCREEN_AUDIO_STOP' });
  }
  const next: StoredAudioState = {
    playing: false,
    soundscape: SoundscapeType.OFF,
    volume: prev.volume,
    autoStarted: false,
  };
  await setStoredAudioState(next);
  scheduleCloseOffscreenIfIdle(1500);
  return next;
}

async function setBackgroundAudioVolume(volume: number): Promise<StoredAudioState> {
  const safeVolume = clampVolume(volume);
  const prev = await getStoredAudioState();
  if (await hasOffscreenDocument()) {
    await sendToOffscreen({
      type: 'DIHN_OFFSCREEN_AUDIO_VOLUME',
      volume: safeVolume,
    });
  }
  const next: StoredAudioState = { ...prev, volume: safeVolume };
  return setStoredAudioState(next);
}

async function playBackgroundChime(): Promise<void> {
  clearCloseIdleTimer();
  await ensureOffscreenDocument();
  await sendToOffscreen({ type: 'DIHN_OFFSCREEN_AUDIO_CHIME' });
  const state = await getStoredAudioState();
  if (!state.playing) {
    scheduleCloseOffscreenIfIdle(1500);
  }
}

async function syncAndGetAudioState(): Promise<StoredAudioState> {
  const stored = await getStoredAudioState();
  const hasDoc = await hasOffscreenDocument();
  if (!hasDoc) {
    if (stored.playing) {
      return setStoredAudioState({
        ...stored,
        playing: false,
        soundscape: SoundscapeType.OFF,
        autoStarted: false,
      });
    }
    return stored;
  }

  const live = await sendToOffscreen<{
    playing?: boolean;
    soundscape?: SoundscapeType;
    volume?: number;
  }>({ type: 'DIHN_OFFSCREEN_AUDIO_STATE' });
  if (!live) return stored;

  const synced: StoredAudioState = {
    playing: Boolean(live.playing),
    soundscape: live.playing
      ? (live.soundscape ?? stored.soundscape)
      : SoundscapeType.OFF,
    volume: clampVolume(live.volume ?? stored.volume),
    autoStarted: live.playing ? stored.autoStarted : false,
  };
  return setStoredAudioState(synced);
}

function notify(id: string, title: string, message: string): void {
  chrome.notifications.create(id, {
    type: 'basic',
    iconUrl: 'icons/icon-128.png',
    title,
    message,
    silent: true,
  });
}

function registerContextMenus(): void {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_SAVE_MEMORY,
      title: 'احفظ في خزنة ذاكرة ذِهن',
      contexts: ['page', 'selection', 'link'],
    });
    chrome.contextMenus.create({
      id: MENU_QUICK_TASK,
      title: 'أضف كمهمة سريعة في ذِهن',
      contexts: ['selection', 'page'],
    });
  });
}

async function ensureAlarm(): Promise<void> {
  const existing = await chrome.alarms.get(ALARM_SESSION_SYNC);
  if (!existing) {
    chrome.alarms.create(ALARM_SESSION_SYNC, { periodInMinutes: 1 });
  }
}

async function syncFocusBadge(): Promise<void> {
  const cfg = await getExtConfig();
  if (!cfg.accessToken) {
    await chrome.action.setBadgeText({ text: '' });
    await chrome.alarms.clear(ALARM_SESSION_END);
    const audio = await getStoredAudioState();
    if (audio.playing) {
      await stopBackgroundAudio();
    }
    return;
  }

  try {
    const stats = await extApi.getFocusStats();
    const nowMs = Date.now();
    const active = stats.activeSession;
    const badge = computeBadgeState(active, nowMs);
    await chrome.action.setBadgeBackgroundColor({ color: badge.color });
    await chrome.action.setBadgeText({ text: badge.text });

    // Schedule exact one-shot wake-up alarm when timed session ends
    if (
      active &&
      active.status === FocusSessionStatus.ACTIVE &&
      active.mode !== FocusSessionMode.OPEN &&
      active.plannedSeconds !== null
    ) {
      const elapsedSec = Math.max(
        0,
        Math.floor((nowMs - new Date(active.startedAt).getTime()) / 1000) -
          active.totalPausedSeconds,
      );
      const remainingSec = Math.max(0, active.plannedSeconds - elapsedSec);
      if (remainingSec > 0) {
        chrome.alarms.create(ALARM_SESSION_END, {
          when: nowMs + remainingSec * 1000 + 250,
        });
      } else {
        await chrome.alarms.clear(ALARM_SESSION_END);
      }
    } else {
      await chrome.alarms.clear(ALARM_SESSION_END);
    }

    const audio = await getStoredAudioState();
    if (
      audio.playing &&
      audio.autoStarted &&
      (!active || active.status === FocusSessionStatus.PAUSED)
    ) {
      await stopBackgroundAudio();
    }

    if (badge.finishedNow && active) {
      const key = `${active.id}:${active.plannedSeconds ?? 0}`;
      if (lastNotifiedSessionKey !== key) {
        lastNotifiedSessionKey = key;
        await stopBackgroundAudio();
        await playBackgroundChime();
        notify(
          `dihn-timer-${active.id}`,
          'ذِهن — انتهى مؤقت التركيز',
          active.taskTitle
            ? `أحسنت! أتممت شوطاً في: ${active.taskTitle}`
            : 'انتهت جلسة التركيز بهدوء.',
        );
      }
    }
  } catch {
    // Keep silent if offline or token expired
  }
}

async function flashSuccessBadge(): Promise<void> {
  await chrome.action.setBadgeBackgroundColor({ color: '#34A876' });
  await chrome.action.setBadgeText({ text: '✓' });
  setTimeout(() => {
    void syncFocusBadge();
  }, 2500);
}

chrome.runtime.onInstalled.addListener(() => {
  registerContextMenus();
  void ensureAlarm();
  void syncFocusBadge();
});

chrome.runtime.onStartup.addListener(() => {
  registerContextMenus();
  void ensureAlarm();
  void syncFocusBadge();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_SESSION_SYNC || alarm.name === ALARM_SESSION_END) {
    void syncFocusBadge();
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.target === 'offscreen') {
    return false;
  }

  switch (msg.type) {
    case 'DIHN_SYNC_BADGE': {
      void syncFocusBadge().then(() => sendResponse({ ok: true }));
      return true;
    }

    case 'DIHN_AUDIO_START': {
      void startBackgroundAudio(
        msg.soundscape as SoundscapeType,
        typeof msg.volume === 'number' ? msg.volume : 0.28,
        Boolean(msg.autoStarted),
      ).then((state) => sendResponse(state));
      return true;
    }

    case 'DIHN_AUDIO_STOP': {
      void stopBackgroundAudio().then((state) => sendResponse(state));
      return true;
    }

    case 'DIHN_AUDIO_VOLUME': {
      void setBackgroundAudioVolume(
        typeof msg.volume === 'number' ? msg.volume : 0.28,
      ).then((state) => sendResponse(state));
      return true;
    }

    case 'DIHN_AUDIO_CHIME': {
      void playBackgroundChime().then(() => sendResponse({ ok: true }));
      return true;
    }

    case 'DIHN_AUDIO_GET_STATE': {
      void syncAndGetAudioState().then((state) => sendResponse(state));
      return true;
    }

    default:
      return false;
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const cfg = await getExtConfig();
  if (!cfg.accessToken) {
    notify(
      'dihn-login-needed',
      'ذِهن — سجّل الدخول أولاً',
      'افتح نافذة ذِهن من شريط المتصفح لتسجيل الدخول.',
    );
    return;
  }

  const selection = info.selectionText?.trim() ?? '';
  const linkUrl = info.linkUrl?.trim() ?? '';
  const pageUrl = tab?.url?.trim() ?? info.pageUrl?.trim() ?? '';
  const pageTitle = tab?.title?.trim() ?? '';

  try {
    if (info.menuItemId === MENU_QUICK_TASK) {
      const title = (selection || pageTitle || pageUrl || 'مهمة من المتصفح').slice(
        0,
        240,
      );
      await extApi.createQuickTask(title);
      await flashSuccessBadge();
      notify('dihn-task-saved', 'تمت إضافة المهمة في ذِهن', title);
      return;
    }

    if (info.menuItemId === MENU_SAVE_MEMORY) {
      const targetUrl = linkUrl || (/^https?:\/\//i.test(pageUrl) ? pageUrl : '');
      const title = (selection || pageTitle || targetUrl || 'مذكرة من المتصفح').slice(
        0,
        240,
      );
      await extApi.parkMemoryNote({
        title,
        url: targetUrl || null,
        body: selection && pageTitle ? `من صفحة: ${pageTitle}` : null,
        kind: targetUrl ? MemoryNoteKind.LINK : MemoryNoteKind.NOTE,
      });
      await flashSuccessBadge();
      notify('dihn-memory-saved', 'حُفظت في خزنة ذاكرة ذِهن', title);
    }
  } catch (err) {
    notify(
      'dihn-action-error',
      'ذِهن — تعذر الحفظ',
      err instanceof Error ? err.message : 'تحقق من اتصال خادم ذِهن.',
    );
  }
});
