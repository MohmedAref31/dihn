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
  Volume2,
  VolumeX,
} from 'lucide-react';
import Link from 'next/link';
import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  playSoftTick,
  playSparkIgniteChime,
  playWinCelebrationChime,
} from '../../lib/focus-chime';
import { WinSparkBurst } from '../win-spark-burst';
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
  const [sourceText, setSourceText] = useState<string>(initialPreset.rawText);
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
  const [allCleared, setAllCleared] = useState(false);
  const [winsCount, setWinsCount] = useState(0);
  const [stageKey, setStageKey] = useState(0);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [celebrating, setCelebrating] = useState(false);
  const [glowing, setGlowing] = useState(false);
  const celebrateTimerRef = useRef<number | null>(null);

  const [sparkSeconds, setSparkSeconds] = useState(IGNITION_SPARK_SECONDS);
  const [sparkRunning, setSparkRunning] = useState(false);
  const [sparkDone, setSparkDone] = useState(false);

  const triggerCelebration = () => {
    if (celebrateTimerRef.current) {
      window.clearTimeout(celebrateTimerRef.current);
    }
    setCelebrating(false);
    setGlowing(false);
    // Queue onto next frame so repeated completions replay cleanly.
    window.requestAnimationFrame(() => {
      setCelebrating(true);
      setGlowing(true);
      celebrateTimerRef.current = window.setTimeout(() => {
        setCelebrating(false);
        setGlowing(false);
      }, 920);
    });
    if (soundEnabled) {
      playWinCelebrationChime();
    }
  };

  useEffect(() => {
    return () => {
      if (celebrateTimerRef.current) {
        window.clearTimeout(celebrateTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!sparkRunning) return;
    const id = window.setInterval(() => {
      setSparkSeconds((prev) => {
        if (prev <= 1) {
          setSparkRunning(false);
          setSparkDone(true);
          setFeedbackNote('انتهت الدقيقتان — كسرت جمود البداية بالفعل.');
          setCelebrating(true);
          setGlowing(true);
          if (celebrateTimerRef.current) {
            window.clearTimeout(celebrateTimerRef.current);
          }
          celebrateTimerRef.current = window.setTimeout(() => {
            setCelebrating(false);
            setGlowing(false);
          }, 920);
          if (soundEnabled) {
            playWinCelebrationChime();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [sparkRunning, soundEnabled]);

  const resetFrictionState = () => {
    setUsingSmallerStep(false);
    setSwappedToEasier(false);
    setParkedCountExtra(0);
    setFeedbackNote(null);
    setAllCleared(false);
    setSparkRunning(false);
    setSparkDone(false);
    setSparkSeconds(IGNITION_SPARK_SECONDS);
    setStageKey((k) => k + 1);
  };

  const handlePickPreset = (presetId: string) => {
    const preset = BRAIN_DUMP_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setSourceText(preset.rawText);
    setCustomDraft('');
    setPreview({
      nowTask: preset.nowTask,
      todayQueue: [...preset.todayQueue],
      memoryVault: [...preset.memoryVault],
    });
    resetFrictionState();
    setHasInteracted(true);
    if (soundEnabled) playSoftTick(true);
  };

  const handlePickNextPreset = () => {
    const currentIdx = BRAIN_DUMP_PRESETS.findIndex(
      (p) => p.id === activePresetId,
    );
    const next =
      BRAIN_DUMP_PRESETS[(currentIdx + 1) % BRAIN_DUMP_PRESETS.length];
    handlePickPreset(next.id);
  };

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = customDraft.trim();
    if (!trimmed) return;
    const distilled = distillLocalBrainDump(trimmed);
    setActivePresetId('custom');
    setSourceText(trimmed);
    setPreview(distilled);
    resetFrictionState();
    setFeedbackNote('رتّبنا فكرتك محلياً: مهمة واحدة الآن، والباقي محفوظ بهدوء.');
    setHasInteracted(true);
    if (soundEnabled) playSoftTick(true);
  };

  const handleToggleSpark = () => {
    setHasInteracted(true);
    if (sparkDone) {
      setSparkSeconds(IGNITION_SPARK_SECONDS);
      setSparkDone(false);
      setSparkRunning(true);
      setFeedbackNote(null);
      if (soundEnabled) playSparkIgniteChime();
      return;
    }
    const nextRunning = !sparkRunning;
    setSparkRunning(nextRunning);
    if (soundEnabled) {
      if (nextRunning) {
        playSparkIgniteChime();
      } else {
        playSoftTick(false);
      }
    }
  };

  const handleResetSpark = () => {
    setSparkRunning(false);
    setSparkDone(false);
    setSparkSeconds(IGNITION_SPARK_SECONDS);
    if (soundEnabled) playSoftTick(false);
  };

  const handleCompleteNowTask = () => {
    setHasInteracted(true);
    setWinsCount((c) => c + 1);
    setSparkRunning(false);
    setSparkDone(false);
    setSparkSeconds(IGNITION_SPARK_SECONDS);
    setUsingSmallerStep(false);
    setSwappedToEasier(false);
    triggerCelebration();

    if (preview.todayQueue.length === 0) {
      setAllCleared(true);
      setFeedbackNote('أنجزت مهام اليوم بهدوء — دقيقتان كانت كافية للبداية.');
      setStageKey((k) => k + 1);
      return;
    }

    const [nextTitle, ...restQueue] = preview.todayQueue;
    const nextDistilled = distillLocalBrainDump(nextTitle);
    setPreview({
      nowTask: nextDistilled.nowTask,
      todayQueue: restQueue,
      memoryVault: preview.memoryVault,
    });
    setFeedbackNote('جميل! انتقلت المهمة التالية إلى «الآن فقط».');
    setStageKey((k) => k + 1);
  };

  const handleShrinkStep = () => {
    setHasInteracted(true);
    setUsingSmallerStep(true);
    setFeedbackNote('صغّرنا خطوة البداية لتصير أخف على ذهنك الآن.');
    if (soundEnabled) playSoftTick(true);
  };

  const handleParkDistraction = () => {
    setHasInteracted(true);
    setParkedCountExtra((n) => n + 1);
    setFeedbackNote('ركنّا الفكرة في خزنة الذاكرة — لن تضيع ولن تقاطعك.');
    if (soundEnabled) playSoftTick(true);
  };

  const handleLowEnergy = () => {
    setHasInteracted(true);
    setSwappedToEasier(true);
    setUsingSmallerStep(false);
    setFeedbackNote('بدّلنا لمهمة أخف تناسب طاقتك الحالية بدون ذنب.');
    setStageKey((k) => k + 1);
    if (soundEnabled) playSoftTick(true);
  };

  const displayedTitle = swappedToEasier
    ? preview.nowTask.easierTaskTitle
    : preview.nowTask.title;
  const displayedEntryStep = swappedToEasier
    ? preview.nowTask.easierEntryStep
    : usingSmallerStep
      ? preview.nowTask.smallerEntryStep
      : preview.nowTask.entryStep;

  const totalTodayCount = allCleared
    ? 0
    : Math.min(FOCUS_CAP_DEFAULT, 1 + preview.todayQueue.length);
  const vaultCount = preview.memoryVault.length + parkedCountExtra;
  const sparkProgress = 1 - sparkSeconds / IGNITION_SPARK_SECONDS;

  return (
    <div
      className={`surface-monolith relative min-w-0 max-w-full overflow-hidden rounded-[28px] p-5 sm:p-6 smooth-t ${
        sparkRunning ? 'surface-monolith-active' : ''
      } ${glowing ? 'celebrate-glow' : ''}`}
    >
      <WinSparkBurst active={celebrating} />

      {/* Top bar: subtle label + focus cap + quiet sound toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full ${sparkRunning ? 'timer-breath' : ''}`}
            style={{
              backgroundColor: sparkRunning
                ? 'var(--accent)'
                : allCleared
                  ? 'var(--amber)'
                  : 'var(--win)',
            }}
          />
          <span>جرّب الترتيب بنفسك (محلياً)</span>
        </div>

        <div className="flex items-center gap-1.5">
          {winsCount > 0 ? (
            <span
              className="check-pop rounded-full px-2.5 py-1 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--win-soft)',
                color: 'var(--win-text)',
              }}
            >
              أُنجز {winsCount}
            </span>
          ) : null}

          <span
            className="rounded-full px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]"
            style={{ backgroundColor: 'var(--bg-pill)' }}
          >
            {totalTodayCount}/{FOCUS_CAP_DEFAULT} سقف اليوم
          </span>

          <button
            type="button"
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              if (next) playSoftTick(true);
            }}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? 'كتم أصوات المعاينة' : 'تفعيل أصوات المعاينة'}
            title={soundEnabled ? 'كتم الأصوات اللطيفة' : 'تفعيل الأصوات اللطيفة'}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[var(--text-muted)] smooth-t hover:bg-[var(--bg-card-hover)] hover:text-[var(--text-primary)]"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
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

      {/* Quiet raw clutter source echo so visitors feel clutter -> clarity */}
      <p
        title={sourceText}
        className="mt-3 min-w-0 max-w-full truncate text-xs text-[var(--text-placeholder)]"
      >
        <span className="font-semibold text-[var(--text-muted)]">قبل الترتيب: </span>
        «{sourceText}»
      </p>

      {/* Now Task Stage or Calm Cleared State */}
      {allCleared ? (
        <div key={`cleared-${stageKey}`} className="panel-in mt-5 space-y-4 py-4 text-center">
          <div
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border"
            style={{
              backgroundColor: 'var(--win-soft)',
              borderColor: 'var(--win-border)',
              color: 'var(--win-text)',
            }}
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12l5 5L20 7" className="check-draw" />
            </svg>
          </div>
          <div className="space-y-1">
            <p className="text-lg font-bold text-[var(--text-primary)]">
              أنجزت مهام اليوم بهدوء
            </p>
            <p className="text-sm text-[var(--text-secondary)]">
              دقيقتان كانت كافية لكسر الجمود وإغلاق يومك بدون ضغط.
            </p>
          </div>
          <button
            type="button"
            onClick={handlePickNextPreset}
            className="cta-tonal pressable inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>جرّب مثالاً آخر</span>
          </button>
        </div>
      ) : (
        <div key={stageKey} className="panel-in mt-4 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
                <span style={{ color: 'var(--accent-text)' }}>الآن فقط</span>
                {sparkRunning ? (
                  <span className="tabular-nums text-[var(--text-secondary)]">
                    جارٍ التركيز…
                  </span>
                ) : sparkDone ? (
                  <span
                    className="inline-flex items-center gap-1"
                    style={{ color: 'var(--win-text)' }}
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    بدأت بالفعل
                  </span>
                ) : null}
              </div>

              <p className="mt-1.5 text-lg font-bold leading-snug text-[var(--text-primary)] sm:text-xl">
                {displayedTitle}
              </p>

              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                <span className="font-semibold text-[var(--text-primary)]">
                  خطوة دقيقتين:{' '}
                </span>
                {displayedEntryStep}
              </p>
            </div>

            <button
              type="button"
              onClick={handleCompleteNowTask}
              aria-label="إنجاز المهمة الحالية"
              title="جرّب شعور إقفال المهمة"
              className="pressable inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--win-border)] px-3 text-xs font-bold smooth-t hover:brightness-110"
              style={{
                backgroundColor: 'var(--win-soft)',
                color: 'var(--win-text)',
              }}
            >
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>أنجزتها</span>
            </button>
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
                className="pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 text-xs font-semibold text-[var(--text-secondary)] smooth-t hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>كبيرة عليّ</span>
              </button>
              <button
                type="button"
                onClick={handleParkDistraction}
                className="pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 text-xs font-semibold text-[var(--text-secondary)] smooth-t hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                <span>خطر ببالي شيء</span>
              </button>
              <button
                type="button"
                onClick={handleLowEnergy}
                className="pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 text-xs font-semibold text-[var(--text-secondary)] smooth-t hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                <BatteryLow className="h-3.5 w-3.5" aria-hidden="true" />
                <span>طاقتي منخفضة</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live polite feedback */}
      <div aria-live="polite" className="mt-3 min-h-[20px]">
        {feedbackNote ? (
          <p
            key={feedbackNote}
            className="panel-in inline-flex items-center gap-1.5 text-xs font-medium"
            style={{ color: 'var(--win-text)' }}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{feedbackNote}</span>
          </p>
        ) : null}
      </div>

      {/* Calm Queue + Vault Summary Footer */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--text-muted)]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            <strong className="font-semibold text-[var(--text-secondary)]">
              قائمة اليوم:
            </strong>{' '}
            {allCleared
              ? 'صافية تماماً'
              : preview.todayQueue.length > 0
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
        <div className="panel-in mt-3 text-start text-xs text-[var(--text-muted)]">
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
