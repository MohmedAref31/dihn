'use client';

import {
  CoachingTone,
  EnergyState,
  SensoryTheme,
  SoundscapeType,
  VisualTimerStyle,
} from '@adhd-sec-brain/shared';
import { Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SOUNDSCAPE_LABELS, SoundscapeEngine } from '../lib/soundscape-engine';
import { applyThemeToDocument, THEME_OPTIONS } from '../lib/theme-engine';

interface Props {
  open: boolean;
  initialTone: CoachingTone;
  initialTheme: SensoryTheme;
  initialTimerStyle: VisualTimerStyle;
  initialSoundscape: SoundscapeType;
  initialEnergy: EnergyState;
  onComplete: (payload: {
    coachingTone: CoachingTone;
    sensoryTheme: SensoryTheme;
    timerStyle: VisualTimerStyle;
    soundscape: SoundscapeType;
    currentEnergy: EnergyState;
    firstDumpText?: string;
  }) => Promise<void>;
  onSkip: () => Promise<void>;
}

const TONE_CHOICES: Array<{
  value: CoachingTone;
  title: string;
  sample: string;
}> = [
  {
    value: CoachingTone.WARM,
    title: 'رفيق دافئ',
    sample: '«خطوة دقيقتين فقط تكفي الآن — أنا معك بلا أي ضغط أو لوم.»',
  },
  {
    value: CoachingTone.DIRECT,
    title: 'محفّز مباشر',
    sample: '«حركة واحدة واضحة الآن، دقيقتان وتدخل في الزخم فوراً!»',
  },
  {
    value: CoachingTone.CALM,
    title: 'هادئ ومختصر',
    sample: '«المهمة الحالية جاهزة. ابدأ بأصغر خطوة لمدة دقيقتين.»',
  },
];

const TIMER_CHOICES: Array<{
  value: VisualTimerStyle;
  title: string;
  hint: string;
}> = [
  { value: VisualTimerStyle.DISK, title: 'قرص مرئي', hint: 'دائرة تتناقص بصرياً لتخفيف عمى الوقت' },
  { value: VisualTimerStyle.BAR, title: 'شريط هادئ', hint: 'شريط عريض يتدرّج مع الوقت' },
  { value: VisualTimerStyle.MINIMAL, title: 'دقائق فقط', hint: 'بدون ثوانٍ متسارعة تقلقك' },
];

const ENERGY_CHOICES: Array<{
  value: EnergyState;
  title: string;
  hint: string;
}> = [
  { value: EnergyState.HEAVY, title: 'بطارية منخفضة', hint: 'ابدأ بشرارة دقيقتين ومهام خفيفة' },
  { value: EnergyState.STEADY, title: 'إيقاع هادئ', hint: 'خطوة واضحة + جلسة مريحة' },
  { value: EnergyState.FLOW, title: 'طاقة انطلاق', hint: 'استثمر النشاط في جلسة عميقة' },
];

export function OnboardingFlow({
  open,
  initialTone,
  initialTheme,
  initialTimerStyle,
  initialSoundscape,
  initialEnergy,
  onComplete,
  onSkip,
}: Props) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [tone, setTone] = useState<CoachingTone>(initialTone);
  const [theme, setTheme] = useState<SensoryTheme>(initialTheme);
  const [timerStyle, setTimerStyle] = useState<VisualTimerStyle>(initialTimerStyle);
  const [soundscape, setSoundscape] = useState<SoundscapeType>(initialSoundscape);
  const [energy, setEnergy] = useState<EnergyState>(initialEnergy);
  const [firstDump, setFirstDump] = useState('');
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [busy, setBusy] = useState(false);

  const previewEngineRef = useRef<SoundscapeEngine | null>(null);
  const previewTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setTone(initialTone);
    setTheme(initialTheme);
    setTimerStyle(initialTimerStyle);
    setSoundscape(initialSoundscape);
    setEnergy(initialEnergy);
    setFirstDump('');
  }, [
    open,
    initialTone,
    initialTheme,
    initialTimerStyle,
    initialSoundscape,
    initialEnergy,
  ]);

  useEffect(() => {
    return () => {
      if (previewTimeoutRef.current) clearTimeout(previewTimeoutRef.current);
      previewEngineRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        e.preventDefault();
        if (previewTimeoutRef.current) clearTimeout(previewTimeoutRef.current);
        previewEngineRef.current?.stop();
        setPreviewPlaying(false);
        setBusy(true);
        void onSkip().finally(() => setBusy(false));
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, busy, onSkip]);

  if (!open) return null;

  const stopPreview = () => {
    if (previewTimeoutRef.current) clearTimeout(previewTimeoutRef.current);
    previewEngineRef.current?.stop();
    setPreviewPlaying(false);
  };

  const handlePreviewSound = (type: SoundscapeType) => {
    setSoundscape(type);
    stopPreview();
    if (type === SoundscapeType.OFF) return;
    if (!previewEngineRef.current) {
      previewEngineRef.current = new SoundscapeEngine();
    }
    previewEngineRef.current.start(type);
    setPreviewPlaying(true);
    previewTimeoutRef.current = setTimeout(() => {
      previewEngineRef.current?.stop();
      setPreviewPlaying(false);
    }, 3200);
  };

  const handleFinish = async () => {
    stopPreview();
    setBusy(true);
    try {
      await onComplete({
        coachingTone: tone,
        sensoryTheme: theme,
        timerStyle,
        soundscape,
        currentEnergy: energy,
        firstDumpText: firstDump.trim() || undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSkipClick = async () => {
    stopPreview();
    setBusy(true);
    try {
      await onSkip();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 backdrop-blur-sm flex items-center justify-center p-4"
      style={{ background: 'var(--modal-backdrop)' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
        className="w-full max-w-xl rounded-3xl surface-panel p-6 sm:p-8 space-y-6 shadow-2xl max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-0.5 rounded-full"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}>
              <Sparkles className="w-3.5 h-3.5" />
              <span>ضبط سريع على مقاسك ({step}/٣)</span>
            </div>
            <h2 id="onboarding-title" className="font-ruqaa text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
              {step === 1
                ? 'كيف تحب أن يتحدث ذِهن معك؟'
                : step === 2
                  ? 'راحتك الحسية والوقت'
                  : 'كيف طاقتك في هذه اللحظة؟'}
            </h2>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleSkipClick}
            className="text-xs px-2.5 py-1.5 rounded-xl surface-card text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center gap-1"
          >
            <span>تخطي</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {step === 1 ? (
          <div className="space-y-2.5">
            {TONE_CHOICES.map((opt) => {
              const active = tone === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setTone(opt.value)}
                  className="w-full text-start rounded-2xl p-4 smooth-t space-y-1 border"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'var(--bg-card)',
                    borderColor: active ? 'var(--accent-border)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="text-sm font-bold text-[var(--text-primary)]">
                    {opt.title}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {opt.sample}
                  </div>
                </button>
              );
            })}
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                ألوان هادئة للعين (معاينة فورية):
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {THEME_OPTIONS.map((opt) => {
                  const active = theme === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setTheme(opt.value);
                        applyThemeToDocument(opt.value);
                      }}
                      className="rounded-2xl p-3 text-start border smooth-t space-y-2"
                      style={{
                        background: active ? 'var(--accent-soft)' : 'var(--bg-card)',
                        borderColor: active ? 'var(--accent-border)' : 'var(--border-subtle)',
                      }}
                    >
                      <div className="flex items-center gap-1.5">
                        {opt.swatches.map((hex) => (
                          <span
                            key={hex}
                            className="w-4 h-4 rounded-full border border-black/20"
                            style={{ background: hex }}
                          />
                        ))}
                      </div>
                      <div className="text-xs font-bold text-[var(--text-primary)]">
                        {opt.label}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] leading-snug">
                        {opt.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                شكل المؤقت البصري:
              </div>
              <div className="grid grid-cols-3 gap-2">
                {TIMER_CHOICES.map((opt) => {
                  const active = timerStyle === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setTimerStyle(opt.value)}
                      className="rounded-2xl p-3 text-start border smooth-t space-y-1"
                      style={{
                        background: active ? 'var(--accent-soft)' : 'var(--bg-card)',
                        borderColor: active ? 'var(--accent-border)' : 'var(--border-subtle)',
                      }}
                    >
                      <div className="text-xs font-bold text-[var(--text-primary)]">
                        {opt.title}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] leading-snug">
                        {opt.hint}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
                <span>صوت الخلفية المهدّئ (يعمل بدون إنترنت — اضغط للمعاينة):</span>
                {previewPlaying ? (
                  <button
                    type="button"
                    onClick={stopPreview}
                    className="text-[11px] flex items-center gap-1"
                    style={{ color: 'var(--win-text)' }}
                  >
                    <VolumeX className="w-3.5 h-3.5" />
                    <span>إيقاف المعاينة</span>
                  </button>
                ) : null}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(Object.values(SoundscapeType) as SoundscapeType[]).map((s) => {
                  const active = soundscape === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => handlePreviewSound(s)}
                      className="rounded-xl px-3 py-2 text-xs font-medium border smooth-t flex items-center justify-center gap-1.5"
                      style={{
                        background: active ? 'var(--win-soft)' : 'var(--bg-card)',
                        borderColor: active ? 'var(--win-border)' : 'var(--border-subtle)',
                        color: active ? 'var(--win-text)' : 'var(--text-secondary)',
                      }}
                    >
                      {s !== SoundscapeType.OFF ? <Volume2 className="w-3.5 h-3.5 shrink-0" /> : null}
                      <span>{SOUNDSCAPE_LABELS[s]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {ENERGY_CHOICES.map((opt) => {
                const active = energy === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setEnergy(opt.value)}
                    className="rounded-2xl p-3.5 text-start border smooth-t space-y-1"
                    style={{
                      background: active ? 'var(--accent-soft)' : 'var(--bg-card)',
                      borderColor: active ? 'var(--accent-border)' : 'var(--border-subtle)',
                    }}
                  >
                    <div className="text-xs font-bold text-[var(--text-primary)]">
                      {opt.title}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] leading-snug">
                      {opt.hint}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="onboarding-first-dump" className="block text-xs font-semibold text-[var(--text-secondary)]">
                اختياري: ما أول شيء يشغل بالك الآن؟ (سأرتّبه لك فوراً)
              </label>
              <input
                id="onboarding-first-dump"
                type="text"
                value={firstDump}
                onChange={(e) => setFirstDump(e.target.value)}
                placeholder="مثال: لازم أبدأ تقرير العميل اليوم، وفكرة أرتب مكتبي..."
                className="w-full surface-input rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
        ) : null}

        <div className="flex items-center justify-between gap-2 pt-2">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="px-4 py-2 rounded-xl surface-card text-xs font-semibold text-[var(--text-secondary)]"
            >
              السابق
            </button>
          ) : (
            <span />
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => {
                stopPreview();
                setStep((s) => (s === 1 ? 2 : 3));
              }}
              className="px-5 py-2.5 rounded-xl cta-primary text-xs font-bold smooth-t"
            >
              التالي
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={handleFinish}
              className="px-5 py-2.5 rounded-xl cta-primary text-xs font-bold smooth-t disabled:opacity-50"
            >
              {busy ? 'جاري التجهيز...' : 'ابدأ مساحتي الآن'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
