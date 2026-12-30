'use client';

import { SensoryTheme } from '@adhd-sec-brain/shared';
import { Github } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getStoredAuthToken } from '../../lib/api-client';
import { playSoftTick } from '../../lib/focus-chime';
import {
  THEME_OPTIONS,
  applyThemeToDocument,
  getCachedTheme,
} from '../../lib/theme-engine';
import { DihnLogo } from '../dihn-logo';

interface LandingHeaderProps {
  onThemeChange?: (theme: SensoryTheme) => void;
  activeTheme: SensoryTheme;
}

export function LandingHeader({ activeTheme, onThemeChange }: LandingHeaderProps) {
  const router = useRouter();
  const [hasToken, setHasToken] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('focus') === '1') {
      router.replace('/app?focus=1');
      return;
    }

    const token = getStoredAuthToken();
    setHasToken(Boolean(token));

    const cached = getCachedTheme();
    if (cached && onThemeChange) {
      onThemeChange(cached);
    }
  }, [router, onThemeChange]);

  const handleSelectTheme = (theme: SensoryTheme) => {
    applyThemeToDocument(theme);
    onThemeChange?.(theme);
    playSoftTick(true);
  };

  const handleCycleTheme = () => {
    const idx = THEME_OPTIONS.findIndex((o) => o.value === activeTheme);
    const next = THEME_OPTIONS[(idx + 1) % THEME_OPTIONS.length];
    handleSelectTheme(next.value);
  };

  const currentOpt =
    THEME_OPTIONS.find((o) => o.value === activeTheme) ?? THEME_OPTIONS[0];
  const nextOpt =
    THEME_OPTIONS[
      (THEME_OPTIONS.findIndex((o) => o.value === activeTheme) + 1) %
        THEME_OPTIONS.length
    ];

  return (
    <header
      className="sticky top-0 z-40 border-b border-[var(--border-subtle)] backdrop-blur-md"
      style={{ backgroundColor: 'color-mix(in srgb, var(--bg-page) 84%, transparent)' }}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          href="/"
          aria-label="ذِهن — الصفحة الرئيسية"
          className="inline-flex min-h-[44px] items-center rounded-xl pe-1 smooth-t hover:opacity-90"
        >
          <DihnLogo variant="lockup" size="sm" />
        </Link>

        <nav aria-label="التنقل الرئيسي" className="flex items-center gap-1 sm:gap-3">
          <a
            href="https://github.com/MohmedAref31/dihn"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="مستودع ذِهن على GitHub"
            title="GitHub"
            className="pressable inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-secondary)] smooth-t hover:bg-[var(--bg-card-hover)] hover:text-[var(--text-primary)]"
          >
            <Github className="h-[18px] w-[18px]" aria-hidden="true" />
          </a>

          {/* Desktop quiet 3-theme sensory switcher */}
          <div
            role="group"
            aria-label="اختيار الثيم الحسي"
            className="hidden items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-pill)] p-1 sm:inline-flex"
          >
            {THEME_OPTIONS.map((opt) => {
              const selected = activeTheme === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleSelectTheme(opt.value)}
                  aria-pressed={selected}
                  aria-label={`ثيم ${opt.label}`}
                  title={opt.label}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-full smooth-t ${
                    selected
                      ? 'bg-[var(--bg-card-hover)] ring-1 ring-[var(--border-strong)]'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/15"
                    style={{
                      background: `linear-gradient(135deg, ${opt.swatches[0]} 50%, ${opt.swatches[2]} 50%)`,
                    }}
                  />
                </button>
              );
            })}
          </div>

          {/* Mobile single-button sensory theme cycler */}
          <button
            type="button"
            onClick={handleCycleTheme}
            aria-label={`تبديل الثيم إلى ${nextOpt.label}`}
            title={`الثيم الحالي: ${currentOpt.label}`}
            className="pressable inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-pill)] sm:hidden"
          >
            <span
              aria-hidden="true"
              className="h-4 w-4 rounded-full border border-black/15 smooth-t"
              style={{
                background: `linear-gradient(135deg, ${currentOpt.swatches[0]} 50%, ${currentOpt.swatches[2]} 50%)`,
              }}
            />
          </button>

          {!hasToken ? (
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center rounded-xl px-3 text-sm font-medium text-[var(--text-secondary)] smooth-t hover:text-[var(--text-primary)]"
            >
              دخول
            </Link>
          ) : null}

          <Link
            href={hasToken ? '/app' : '/register'}
            className="cta-primary pressable inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 text-sm font-bold sm:px-5"
          >
            {hasToken ? 'افتح مساحتك' : 'ابدأ مجاناً'}
          </Link>
        </nav>
      </div>
    </header>
  );
}
