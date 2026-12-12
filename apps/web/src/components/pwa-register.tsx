'use client';

import { useEffect } from 'react';
import { applyThemeToDocument, getCachedTheme } from '../lib/theme-engine';

export function PwaRegister() {
  useEffect(() => {
    const cached = getCachedTheme();
    if (cached) {
      applyThemeToDocument(cached);
    }
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  }, []);

  return null;
}
