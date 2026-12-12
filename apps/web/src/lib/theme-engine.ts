import { SensoryTheme } from '@adhd-sec-brain/shared';

const THEME_STORAGE_KEY = 'dihn_sensory_theme';

export const THEME_OPTIONS: Array<{
  value: SensoryTheme;
  label: string;
  subtitle: string;
  swatches: [string, string, string];
}> = [
  {
    value: SensoryTheme.OBSIDIAN,
    label: 'ليلي دافئ',
    subtitle: 'داكن هادئ بلمسة قرمزية مريحة للعين',
    swatches: ['#121012', '#1E191D', '#E12D48'],
  },
  {
    value: SensoryTheme.SAGE,
    label: 'غابة هادئة',
    subtitle: 'أخضر داكن عميق يهدّئ التشتّت البصري',
    swatches: ['#0D1512', '#15211D', '#2EB685'],
  },
  {
    value: SensoryTheme.DAYLIGHT,
    label: 'ورق هادئ',
    subtitle: 'خلفية ورقية دافئة بدون بياض ساطع مؤذٍ',
    swatches: ['#F6F2EA', '#FFFDF9', '#1E7E68'],
  },
];

export function applyThemeToDocument(theme: SensoryTheme): void {
  if (typeof document === 'undefined') return;
  const slug = theme.toLowerCase();
  document.documentElement.dataset.theme = slug;
  document.documentElement.style.colorScheme =
    theme === SensoryTheme.DAYLIGHT ? 'light' : 'dark';
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }
}

export function getCachedTheme(): SensoryTheme | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (
      raw === SensoryTheme.OBSIDIAN ||
      raw === SensoryTheme.SAGE ||
      raw === SensoryTheme.DAYLIGHT
    ) {
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}
