import { SensoryTheme } from '@adhd-sec-brain/shared';
import { clampVolume } from './soundscape';

export interface ExtensionConfig {
  accessToken: string;
  apiUrl: string;
  webAppUrl: string;
  cachedTheme: SensoryTheme;
  soundVolume: number;
}

const DEFAULT_CONFIG: ExtensionConfig = {
  accessToken: '',
  apiUrl: 'https://dihn-api.vercel.app',
  webAppUrl: 'https://dihn-navy.vercel.app',
  cachedTheme: SensoryTheme.OBSIDIAN,
  soundVolume: 0.28,
};

const STORAGE_KEY = 'dihn_extension_config';

function hasChromeStorage(): boolean {
  return (
    typeof chrome !== 'undefined' &&
    typeof chrome.storage !== 'undefined' &&
    typeof chrome.storage.local !== 'undefined'
  );
}

export async function getExtConfig(): Promise<ExtensionConfig> {
  if (hasChromeStorage()) {
    const raw = await chrome.storage.local.get(STORAGE_KEY);
    const stored = (raw?.[STORAGE_KEY] ?? {}) as Partial<ExtensionConfig>;
    return {
      accessToken: typeof stored.accessToken === 'string' ? stored.accessToken : '',
      apiUrl: normalizeBaseUrl(stored.apiUrl, DEFAULT_CONFIG.apiUrl),
      webAppUrl: normalizeBaseUrl(stored.webAppUrl, DEFAULT_CONFIG.webAppUrl),
      cachedTheme: isSensoryTheme(stored.cachedTheme)
        ? stored.cachedTheme
        : DEFAULT_CONFIG.cachedTheme,
      soundVolume:
        typeof stored.soundVolume === 'number'
          ? clampVolume(stored.soundVolume)
          : DEFAULT_CONFIG.soundVolume,
    };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONFIG };
    const stored = JSON.parse(raw) as Partial<ExtensionConfig>;
    return {
      accessToken: typeof stored.accessToken === 'string' ? stored.accessToken : '',
      apiUrl: normalizeBaseUrl(stored.apiUrl, DEFAULT_CONFIG.apiUrl),
      webAppUrl: normalizeBaseUrl(stored.webAppUrl, DEFAULT_CONFIG.webAppUrl),
      cachedTheme: isSensoryTheme(stored.cachedTheme)
        ? stored.cachedTheme
        : DEFAULT_CONFIG.cachedTheme,
      soundVolume:
        typeof stored.soundVolume === 'number'
          ? clampVolume(stored.soundVolume)
          : DEFAULT_CONFIG.soundVolume,
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export async function saveExtConfig(
  patch: Partial<ExtensionConfig>,
): Promise<ExtensionConfig> {
  const current = await getExtConfig();
  const next: ExtensionConfig = {
    accessToken:
      patch.accessToken !== undefined ? patch.accessToken.trim() : current.accessToken,
    apiUrl:
      patch.apiUrl !== undefined
        ? normalizeBaseUrl(patch.apiUrl, DEFAULT_CONFIG.apiUrl)
        : current.apiUrl,
    webAppUrl:
      patch.webAppUrl !== undefined
        ? normalizeBaseUrl(patch.webAppUrl, DEFAULT_CONFIG.webAppUrl)
        : current.webAppUrl,
    cachedTheme:
      patch.cachedTheme !== undefined && isSensoryTheme(patch.cachedTheme)
        ? patch.cachedTheme
        : current.cachedTheme,
    soundVolume:
      patch.soundVolume !== undefined
        ? clampVolume(patch.soundVolume)
        : current.soundVolume,
  };

  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [STORAGE_KEY]: next });
  } else {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage failure
    }
  }

  return next;
}

export async function clearAuthToken(): Promise<void> {
  await saveExtConfig({ accessToken: '' });
}

function normalizeBaseUrl(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return fallback;
  if (/^https?:\/\/\S+$/i.test(trimmed)) return trimmed;
  return fallback;
}

function isSensoryTheme(v: unknown): v is SensoryTheme {
  return (
    v === SensoryTheme.OBSIDIAN ||
    v === SensoryTheme.SAGE ||
    v === SensoryTheme.DAYLIGHT
  );
}
