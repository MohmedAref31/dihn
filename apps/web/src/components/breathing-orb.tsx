'use client';

import { useState } from 'react';

interface Props {
  secondsLeft: number;
  onRestart: () => void;
  onParkDistraction: () => void;
  onStartSpark: () => void;
  disableSpark?: boolean;
}

function getBreathPhase(secondsLeft: number): {
  label: string;
  scale: number;
  isComplete: boolean;
} {
  if (secondsLeft <= 0) {
    return {
      label: 'انتهت العشر ثوانٍ. اختر خطوتك',
      scale: 1,
      isComplete: true,
    };
  }
  if (secondsLeft >= 7) {
    return {
      label: 'شهيق بهدوء...',
      scale: 1.18,
      isComplete: false,
    };
  }
  if (secondsLeft >= 5) {
    return {
      label: 'ثبات خفيف...',
      scale: 1.18,
      isComplete: false,
    };
  }
  return {
    label: 'زفير بطيء...',
    scale: 0.88,
    isComplete: false,
  };
}

export function BreathingOrb({
  secondsLeft,
  onRestart,
  onParkDistraction,
  onStartSpark,
  disableSpark = false,
}: Props) {
  const [holding, setHolding] = useState(false);
  const phase = getBreathPhase(secondsLeft);
  const progress = Math.max(0, Math.min(1, (10 - secondsLeft) / 10));
  const r = 24;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - progress);
  const tone = phase.isComplete ? 'var(--win)' : 'var(--amber)';
  const toneSoft = phase.isComplete ? 'var(--win-soft)' : 'var(--amber-soft)';
  const toneText = phase.isComplete ? 'var(--win-text)' : 'var(--amber-text)';

  const orbScale = holding ? Math.max(phase.scale, 1.12) : phase.scale;

  return (
    <div
      className="panel-in border-s-2 ps-3.5 py-3 pe-3 rounded-e-xl flex flex-wrap items-center justify-between gap-3"
      style={{ background: toneSoft, borderColor: tone }}
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <button
          type="button"
          onPointerDown={() => setHolding(true)}
          onPointerUp={() => setHolding(false)}
          onPointerLeave={() => setHolding(false)}
          onBlur={() => setHolding(false)}
          onClick={() => {
            if (phase.isComplete) onRestart();
          }}
          aria-label={
            phase.isComplete
              ? 'إعادة وقفة التنفس لعشر ثوانٍ'
              : 'اضغط مع الاستمرار للتهدئة'
          }
          className="relative w-14 h-14 shrink-0 rounded-full flex items-center justify-center focus-visible:outline-2"
          style={{ outlineColor: toneText }}
        >
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full"
            style={{
              background: toneSoft,
              border: `1px solid ${tone}`,
              opacity: holding ? 0.9 : 0.45,
              transform: `scale(${orbScale})`,
              boxShadow: holding ? `0 0 0 6px ${toneSoft}` : 'none',
              transition:
                'transform 900ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease, box-shadow 220ms ease',
            }}
          />
          <svg
            className="relative w-14 h-14 -rotate-90 pointer-events-none"
            viewBox="0 0 56 56"
            aria-hidden="true"
          >
            <circle
              cx="28"
              cy="28"
              r={r}
              fill="none"
              stroke="var(--border-subtle)"
              strokeWidth="2.5"
            />
            <circle
              cx="28"
              cy="28"
              r={r}
              fill="none"
              stroke={tone}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 950ms linear, stroke 300ms ease' }}
            />
          </svg>
          <span
            className="absolute text-xs font-bold tabular-nums"
            style={{ color: toneText }}
          >
            {phase.isComplete ? '✓' : secondsLeft}
          </span>
        </button>

        <div className="space-y-0.5 min-w-0">
          <div className="font-bold text-xs leading-snug" style={{ color: toneText }}>
            {holding ? 'أنت هنا الآن، تنفّس ببطء' : phase.label}
          </div>
          <div className="text-xs text-[var(--text-secondary)]">
            {phase.isComplete
              ? 'اضغط الدائرة لإعادة ١٠ ث، أو اختر خطوتك:'
              : 'اضغط مطولاً على الدائرة أثناء التنفس'}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {phase.isComplete ? (
          <button
            type="button"
            onClick={onRestart}
            className="pressable min-h-[36px] px-3 py-1.5 rounded-lg surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium"
          >
            ١٠ ث إضافية
          </button>
        ) : null}
        <button
          type="button"
          onClick={onParkDistraction}
          className="pressable min-h-[36px] px-3 py-1.5 rounded-lg cta-tonal font-semibold"
        >
          اركن التشتيت
        </button>
        <button
          type="button"
          disabled={disableSpark}
          onClick={onStartSpark}
          className="pressable min-h-[36px] px-3 py-1.5 rounded-lg font-bold disabled:opacity-50"
          style={{
            background: 'var(--accent-soft)',
            color: 'var(--accent-text)',
          }}
        >
          ٢ د شرارة
        </button>
      </div>
    </div>
  );
}
