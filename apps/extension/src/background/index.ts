import { MemoryNoteKind } from '@adhd-sec-brain/shared';
import { extApi } from '../shared/api';
import { computeBadgeState } from '../shared/badge';
import { getExtConfig } from '../shared/storage';

const MENU_SAVE_MEMORY = 'dihn-save-memory';
const MENU_QUICK_TASK = 'dihn-quick-task';
const ALARM_SESSION_SYNC = 'dihn-session-sync';

let lastNotifiedSessionKey = '';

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
    return;
  }

  try {
    const stats = await extApi.getFocusStats();
    const badge = computeBadgeState(stats.activeSession, Date.now());
    await chrome.action.setBadgeBackgroundColor({ color: badge.color });
    await chrome.action.setBadgeText({ text: badge.text });

    if (badge.finishedNow && stats.activeSession) {
      const key = `${stats.activeSession.id}:${stats.activeSession.plannedSeconds ?? 0}`;
      if (lastNotifiedSessionKey !== key) {
        lastNotifiedSessionKey = key;
        notify(
          `dihn-timer-${stats.activeSession.id}`,
          'ذِهن — انتهى مؤقت التركيز',
          stats.activeSession.taskTitle
            ? `أحسنت! أتممت شوطاً في: ${stats.activeSession.taskTitle}`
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
  if (alarm.name === ALARM_SESSION_SYNC) {
    void syncFocusBadge();
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === 'DIHN_SYNC_BADGE') {
    void syncFocusBadge().then(() => sendResponse({ ok: true }));
    return true;
  }
  return false;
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
