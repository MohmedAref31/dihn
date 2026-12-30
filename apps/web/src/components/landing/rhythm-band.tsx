'use client';

import { CoachingTone, EnergyState, SensoryTheme } from '@adhd-sec-brain/shared';
import { Bell, Compass, Moon, Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getEnergyGuidance, getGreeting } from '../../lib/coaching-copy';
import { playSoftTick } from '../../lib/focus-chime';
import { THEME_OPTIONS, applyThemeToDocument } from '../../lib/theme-engine';

const TONE_OPTIONS: ReadonlyArray<{ value: CoachingTone; label: string }> = [
  { value: CoachingTone.WARM, label: 'دافئ' },
  { value: CoachingTone.DIRECT, label: 'مباشر' },
  { value: CoachingTone.CALM, label: 'هادئ' },
];

const ENERGY_OPTIONS: ReadonlyArray<{ value: EnergyState; label: string }> = [
  { value: EnergyState.HEAVY, label: 'بطارية منخفضة' },
  { value: EnergyState.STEADY, label: 'إيقاع متوازن' },
  { value: EnergyState.FLOW, label: 'طاقة انطلاق' },
];

interface RhythmBandProps {
  activeTheme: SensoryTheme;
  onThemeChange: (theme: SensoryTheme) => void;
}

export function RhythmBand({ activeTheme, onThemeChange }: RhythmBandProps) {
  const [tone, setTone] = useState<CoachingTone>(CoachingTone.WARM);
  const [energy, setEnergy] = useState<EnergyState>(EnergyState.HEAVY);
  const [localHour, setLocalHour] = useState<number>(9);
  const [prayerPreviewOn, setPrayerPreviewOn] = useState(false);

  useEffect(() => {
    setLocalHour(new Date().getHours());
  }, []);

  const greeting = getGreeting(tone, undefined, localHour);
  const guidance = getEnergyGuidance(tone, energy);

  const quoteStyle =
    energy === EnergyState.HEAVY
      ? {
          borderColor: 'var(--win-border)',
          backgroundColor: 'var(--win-soft)',
        }
      : energy === EnergyState.FLOW
        ? {
            borderColor: 'var(--accent-border)',
            backgroundColor: 'var(--accent-soft)',
          }
        : undefined;

  const handleSelectTheme = (theme: SensoryTheme) => {
    applyThemeToDocument(theme);
    onThemeChange(theme);
    playSoftTick(true);
  };

  return (
    <section
      id="rhythm"
      aria-labelledby="rhythm-heading"
      className="border-y border-[var(--border-subtle)] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Right (start in RTL): Live voice & energy preview */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3">
              <p className="text-xs font-bold tracking-wide" style={{ color: 'var(--accent-text)' }}>
                يتكيّف مع حالتك اللحظية
              </p>
              <h2
                id="rhythm-heading"
                className="text-2xl font-bold leading-tight text-[var(--text-primary)] sm:text-3xl"
              >
                مُصمَّم لإيقاعك الحقيقي، لا لإيقاع الآلة
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
                اختر نبرة المرافقة وحالة طاقتك الآن، وجرّب كيف يتغيّر خطاب ذِهن الفعلي
                دون تعنيف أو توقعات غير واقعية.
              </p>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-[var(--text-muted)]">
                  نبرة المرافقة
                </span>
                <div role="group" aria-label="اختيار نبرة المرافقة" className="flex flex-wrap gap-2">
                  {TONE_OPTIONS.map((opt) => {
                    const selected = tone === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setTone(opt.value);
                          playSoftTick(true);
                        }}
                        aria-pressed={selected}
                        className={`pressable min-h-[44px] rounded-xl px-4 text-sm font-semibold smooth-t ${
                          selected
                            ? 'border border-[var(--accent-border)] text-[var(--text-primary)]'
                            : 'border border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                        }`}
                        style={selected ? { backgroundColor: 'var(--accent-soft)' } : undefined}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-[var(--text-muted)]">
                  حالة الطاقة الآن
                </span>
                <div role="group" aria-label="اختيار حالة الطاقة" className="flex flex-wrap gap-2">
                  {ENERGY_OPTIONS.map((opt) => {
                    const selected = energy === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setEnergy(opt.value);
                          playSoftTick(true);
                        }}
                        aria-pressed={selected}
                        className={`pressable min-h-[44px] rounded-xl px-4 text-sm font-semibold smooth-t ${
                          selected
                            ? 'border border-[var(--win-border)] text-[var(--text-primary)]'
                            : 'border border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                        }`}
                        style={selected ? { backgroundColor: 'var(--win-soft)' } : undefined}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <blockquote
              key={`${tone}-${energy}-${localHour}`}
              aria-live="polite"
              className="surface-panel panel-in rounded-2xl p-5 space-y-1.5 smooth-t"
              style={quoteStyle}
            >
              <p className="text-base font-bold text-[var(--text-primary)]">{greeting}</p>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{guidance}</p>
            </blockquote>
          </div>

          {/* Left (end in RTL): Quiet editorial list of rhythm details */}
          <div className="lg:col-span-6 divide-y divide-[var(--border-subtle)]">
            <div className="flex gap-4 pb-6">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)]"
                style={{ backgroundColor: 'var(--bg-card)' }}
              >
                <Compass className="h-5 w-5" style={{ color: 'var(--win-text)' }} aria-hidden="true" />
              </div>
              <div className="space-y-2.5 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    مرتكز الصلاة
                  </h3>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-xs font-medium text-[var(--text-muted)]"
                    style={{ backgroundColor: 'var(--bg-pill)' }}
                  >
                    اختياري · بدون إنترنت
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  ثبّت جلسة تركيزك على وقت الصلاة القادمة مع هامش تحضير مريح.
                  التوقف المؤقت يحسب دقائق تركيزك الحقيقية دون أن يزحف بالموعد بعد الأذان.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPrayerPreviewOn((v) => !v);
                    playSoftTick(!prayerPreviewOn);
                  }}
                  aria-pressed={prayerPreviewOn}
                  className="pressable inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] px-3.5 text-xs font-semibold text-[var(--text-secondary)] smooth-t hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                  style={
                    prayerPreviewOn
                      ? {
                          borderColor: 'var(--win-border)',
                          backgroundColor: 'var(--win-soft)',
                          color: 'var(--win-text)',
                        }
                      : undefined
                  }
                >
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: prayerPreviewOn
                        ? 'var(--win)'
                        : 'var(--text-muted)',
                    }}
                  />
                  <span>
                    {prayerPreviewOn
                      ? 'تنتهي قبل العصر · هامش ١٠ د · التوقف لا يزحف بالوقت'
                      : 'معاينة تثبيت جلسة قبل الصلاة'}
                  </span>
                </button>
              </div>
            </div>

            <div className="flex gap-4 py-6">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)]"
                style={{ backgroundColor: 'var(--bg-card)' }}
              >
                <Moon className="h-5 w-5" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
              </div>
              <div className="space-y-3 flex-1">
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    ثلاثة ثيمات حسية هادئة
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                    جرّبها الآن — اختيارك يبقى محفوظاً معك عند إنشاء حسابك ودخول مساحتك.
                  </p>
                </div>
                <div role="group" aria-label="تجربة الثيمات الحسية" className="flex flex-wrap gap-2">
                  {THEME_OPTIONS.map((opt) => {
                    const selected = activeTheme === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => handleSelectTheme(opt.value)}
                        aria-pressed={selected}
                        className={`pressable inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold smooth-t ${
                          selected
                            ? 'border-[var(--accent-border)] text-[var(--text-primary)]'
                            : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                        }`}
                        style={selected ? { backgroundColor: 'var(--accent-soft)' } : undefined}
                      >
                        <span
                          aria-hidden="true"
                          className="h-3.5 w-3.5 rounded-full border border-black/15"
                          style={{
                            background: `linear-gradient(135deg, ${opt.swatches[0]} 50%, ${opt.swatches[2]} 50%)`,
                          }}
                        />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex gap-4 pt-6">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)]"
                style={{ backgroundColor: 'var(--bg-card)' }}
              >
                <Smartphone className="h-5 w-5" style={{ color: 'var(--amber-text)' }} aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    ويب وتطبيق هاتف قابل للتثبيت (PWA)
                  </h3>
                  <Bell className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                </div>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  ثبّته على هاتفك أو حاسوبك ليفتح فوراً على مساحتك، وشارك إليه الروابط
                  والأفكار مباشرة إلى خزنة الذاكرة مع إشعارات تركيز هادئة وأصوات خلفية أوفلاين.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
