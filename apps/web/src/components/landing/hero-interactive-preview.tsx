'use client';

import {
  Archive,
  BatteryLow,
  Check,
  Flame,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import {
  BRAIN_DUMP_PRESETS,
  DistilledPreview,
  FOCUS_CAP_DEFAULT,
  IGNITION_SPARK_SECONDS,
  distillLocalBrainDump,
} from './landing-data';

function formatClock(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function HeroInteractivePreview() {
  const initialPreset = BRAIN_DUMP_PRESETS[0];
  const [activePresetId, setActivePresetId] = useState<string>(initialPreset.id);
  const [customDraft, setCustomDraft] = useState('');
  const [preview, setPreview] = useState<DistilledPreview>({
    nowTask: initialPreset.nowTask,
    todayQueue: [...initialPreset.todayQueue],
    memoryVault: [...initialPreset.memoryVault],
  });

  const [usingSmallerStep, setUsingSmallerStep] = useState(false);
  const [swappedToEasier, setSwappedToEasier] = useState(false);
  const [parkedCountExtra, setParkedCountExtra] = useState(0);
  const [feedbackNote, setFeedbackNote] = useState<string | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);

  const [sparkSeconds, setSparkSeconds] = useState(IGNITION_SPARK_SECONDS);
  const [sparkRunning, setSparkRunning] = useState(false);
  const [sparkDone, setSparkDone] = useState(false);

  useEffect(() => {
    if (!sparkRunning) return;
    const id = window.setInterval(() => {
      setSparkSeconds((prev) => {
        if (prev <= 1) {
          setSparkRunning(false);
          setSparkDone(true);
          setFeedbackNote('انتهت الدقيقتان — كسرت جمود البداية بالفعل.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [sparkRunning]);

  const resetFrictionState = () => {
    setUsingSmallerStep(false);
    setSwappedToEasier(false);
    setParkedCountExtra(0);
    setFeedbackNote(null);
    setSparkRunning(false);
    setSparkDone(false);
    setSparkSeconds(IGNITION_SPARK_SECONDS);
  };

  const handlePickPreset = (presetId: string) => {
    const preset = BRAIN_DUMP_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setCustomDraft('');
    setPreview({
      nowTask: preset.nowTask,
      todayQueue: [...preset.todayQueue],
      memoryVault: [...preset.memoryVault],
    });
    resetFrictionState();
    setHasInteracted(true);
  };

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = customDraft.trim();
    if (!trimmed) return;
    const distilled = distillLocalBrainDump(trimmed);
    setActivePresetId('custom');
    setPreview(distilled);
    resetFrictionState();
    setFeedbackNote('رتّبنا فكرتك محلياً: مهمة واحدة الآن، والباقي محفوظ بهدوء.');
    setHasInteracted(true);
  };

  const handleToggleSpark = () => {
    setHasInteracted(true);
    if (sparkDone) {
      setSparkSeconds(IGNITION_SPARK_SECONDS);
      setSparkDone(false);
      setSparkRunning(true);
      setFeedbackNote(null);
      return;
    }
    setSparkRunning((prev) => !prev);
  };

  const handleResetSpark = () => {
    setSparkRunning(false);
    setSparkDone(false);
    setSparkSeconds(IGNITION_SPARK_SECONDS);
  };

  const handleShrinkStep = () => {
    setHasInteracted(true);
    setUsingSmallerStep(true);
    setFeedbackNote('صغّرنا خطوة البداية لتصير أخف على ذهنك الآن.');
  };

  const handleParkDistraction = () => {
    setHasInteracted(true);
    setParkedCountExtra((n) => n + 1);
    setFeedbackNote('ركنّا الفكرة في خزنة الذاكرة — لن تضيع ولن تقاطعك.');
  };

  const handleLowEnergy = () => {
    setHasInteracted(true);
    setSwappedToEasier(true);
    setUsingSmallerStep(false);
    setFeedbackNote('بدّلنا لمهمة أخف تناسب طاقتك الحالية بدون ذنب.');
  };

  const displayedTitle = swappedToEasier
    ? preview.nowTask.easierTaskTitle
    : preview.nowTask.title;
  const displayedEntryStep = swappedToEasier
    ? preview.nowTask.easierEntryStep
    : usingSmallerStep
      ? preview.nowTask.smallerEntryStep
      : preview.nowTask.entryStep;

  const totalTodayCount = Math.min(FOCUS_CAP_DEFAULT, 1 + preview.todayQueue.length);
  const vaultCount = preview.memoryVault.length + parkedCountExtra;
  const sparkProgress = 1 - sparkSeconds / IGNITION_SPARK_SECONDS;

  return (
    <div
      className={`surface-monolith relative rounded-[28px] p-5 sm:p-6 smooth-t ${
        sparkRunning ? 'surface-monolith-active' : ''
      }`}
    >
      {/* Top bar: subtle label + 3 presets */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--border-subtle)]">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full ${sparkRunning ? 'timer-breath' : ''}`}
            style={{ backgroundColor: sparkRunning ? 'var(--accent)' : 'var(--win)' }}
          />
          <span>جرّب الترتيب بنفسك (محلياً)</span>
        </div>

        <span
          className="rounded-full px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]"
          style={{ backgroundColor: 'var(--bg-pill)' }}
        >
          {totalTodayCount}/{FOCUS_CAP_DEFAULT} سقف اليوم
        </span>
      </div>

      {/* Presets */}
      <div
        role="group"
        aria-label="أمثلة تفريغ ذهني"
        className="mt-4 flex flex-wrap gap-2"
      >
        {BRAIN_DUMP_PRESETS.map((preset) => {
          const active = activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handlePickPreset(preset.id)}
              aria-pressed={active}
              className={`min-h-[44px] rounded-xl px-3.5 text-xs font-semibold smooth-t ${
                active
                  ? 'border border-[var(--accent-border)] text-[var(--text-primary)]'
                  : 'border border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
              style={active ? { backgroundColor: 'var(--accent-soft)' } : undefined}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Single-line custom Brain Dump input */}
      <form onSubmit={handleCustomSubmit} className="mt-3 flex gap-2">
        <label htmlFor="landing-dump-input" className="sr-only">
          اكتب فكرة أو مهمتين لتجربة التفريغ الذهني
        </label>
        <input
          id="landing-dump-input"
          type="text"
          value={customDraft}
          onChange={(e) => setCustomDraft(e.target.value)}
          placeholder="أو اكتب جملة من رأسك (افصل بفاصلة)..."
          className="surface-input min-h-[44px] flex-1 rounded-xl px-3.5 text-sm"
        />
        <button
          type="submit"
          disabled={!customDraft.trim()}
          className="cta-tonal pressable min-h-[44px] shrink-0 rounded-xl px-4 text-xs font-bold disabled:opacity-45"
        >
          رتّب
        </button>
      </form>

      {/* Now Task Stage */}
      <div className="mt-5 space-y-4">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--text-muted)]">
            <span style={{ color: 'var(--accent-text)' }}>الآن فقط</span>
            {sparkRunning ? (
              <span className="tabular-nums text-[var(--text-secondary)]">
                جارٍ التركيز…
              </span>
            ) : sparkDone ? (
              <span className="inline-flex items-center gap-1" style={{ color: 'var(--win-text)' }}>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                بدأت بالفعل
              </span>
            ) : null}
          </div>

          <p className="mt-1.5 text-lg font-bold leading-snug text-[var(--text-primary)] sm:text-xl">
            {displayedTitle}
          </p>

          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--text-primary)]">خطوة دقيقتين: </span>
            {displayedEntryStep}
          </p>
        </div>

        {/* Ignition Spark live timer */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleSpark}
              className="cta-tonal pressable inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold"
              style={
                sparkRunning
                  ? {
                      borderColor: 'var(--accent-border)',
                      backgroundColor: 'var(--accent-soft)',
                    }
                  : undefined
              }
            >
              {sparkRunning ? (
                <>
                  <Pause className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>إيقاف مؤقت · {formatClock(sparkSeconds)}</span>
                </>
              ) : sparkDone ? (
                <>
                  <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>أعد شرارة دقيقتين</span>
                </>
              ) : (
                <>
                  {sparkSeconds < IGNITION_SPARK_SECONDS ? (
                    <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Flame
                      className="h-4 w-4 shrink-0"
                      style={{ color: 'var(--accent-text)' }}
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {sparkSeconds < IGNITION_SPARK_SECONDS
                      ? `متابعة · ${formatClock(sparkSeconds)}`
                      : `ابدأ شرارة دقيقتين · ${formatClock(sparkSeconds)}`}
                  </span>
                </>
              )}
            </button>

            {sparkSeconds < IGNITION_SPARK_SECONDS && !sparkDone ? (
              <button
                type="button"
                onClick={handleResetSpark}
                aria-label="إعادة عداد الشرارة"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-muted)] smooth-t hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div
            aria-hidden="true"
            className="h-1 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--border-subtle)' }}
          >
            <div
              className="h-full rounded-full smooth-t"
              style={{
                width: `${Math.min(100, Math.max(0, sparkProgress * 100))}%`,
                backgroundColor: sparkDone ? 'var(--win)' : 'var(--accent)',
              }}
            />
          </div>
        </div>

        {/* Inline Friction Check */}
        <div className="pt-3 border-t border-[var(--border-subtle)]">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            توقفت أو تشتّت؟ اختر الإحساس:
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleShrinkStep}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 text-xs font-semibold text-[var(--text-secondary)] smooth-t hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>كبيرة عليّ</span>
            </button>
            <button
              type="button"
              onClick={handleParkDistraction}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 text-xs font-semibold text-[var(--text-secondary)] smooth-t hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              <span>خطر ببالي شيء</span>
            </button>
            <button
              type="button"
              onClick={handleLowEnergy}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 text-xs font-semibold text-[var(--text-secondary)] smooth-t hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              <BatteryLow className="h-3.5 w-3.5" aria-hidden="true" />
              <span>طاقتي منخفضة</span>
            </button>
          </div>
        </div>

        {/* Live polite feedback */}
        <div aria-live="polite" className="min-h-[20px]">
          {feedbackNote ? (
            <p
              className="inline-flex items-center gap-1.5 text-xs font-medium"
              style={{ color: 'var(--win-text)' }}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{feedbackNote}</span>
            </p>
          ) : null}
        </div>
      </div>

      {/* Calm Queue + Vault Summary Footer */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--text-muted)]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            <strong className="font-semibold text-[var(--text-secondary)]">
              قائمة اليوم:
            </strong>{' '}
            {preview.todayQueue.length > 0
              ? preview.todayQueue.join(' · ')
              : 'مهمتك فقط تكفي اليوم'}
          </span>
        </div>

        <span
          className="shrink-0 rounded-full px-2.5 py-1 font-medium text-[var(--text-secondary)]"
          style={{ backgroundColor: 'var(--bg-pill)' }}
        >
          خزنة الذاكرة: {vaultCount}
        </span>
      </div>

      {hasInteracted ? (
        <div className="mt-3 text-start text-xs text-[var(--text-muted)]">
          أعجبك الهدوء؟{' '}
          <Link
            href="/register"
            className="inline-flex min-h-[44px] items-center font-semibold underline-offset-4 hover:underline"
            style={{ color: 'var(--accent-text)' }}
          >
            افتح مساحتك المجانية واحفظ مهامك الحقيقية
          </Link>
        </div>
      ) : null}
    </div>
  );
}
