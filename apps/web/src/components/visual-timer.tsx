'use client';

import { VisualTimerStyle } from '@adhd-sec-brain/shared';
import { Pause, Play } from 'lucide-react';

interface Props {
  style: VisualTimerStyle;
  displaySeconds: number;
  progressRatio: number; // 0 to 1 remaining
  isBreak?: boolean;
  isCountUp?: boolean;
  status?: 'idle' | 'active' | 'paused';
  label?: string;
  onTogglePlayPause?: () => void;
  onQuickExtend?: (seconds: number) => void;
  canDecrease?: boolean;
  isAnchored?: boolean;
  disabled?: boolean;
}

export function formatTimerText(sec: number, minimalMinutesOnly = false): string {
  const safe = Math.max(0, sec);
  if (minimalMinutesOnly) {
    const mins = Math.max(1, Math.ceil(safe / 60));
    return safe === 0 ? '0 د' : `${mins} د`;
  }
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const DIAL_TICKS = Array.from({ length: 12 }, (_, idx) => {
  const angleDeg = idx * 30;
  const rad = (angleDeg * Math.PI) / 180;
  const isMajor = idx % 3 === 0;
  const rInner = isMajor ? 27.2 : 28;
  const rOuter = 29.4;
  return {
    idx,
    x1: 30 + Math.cos(rad) * rInner,
    y1: 30 + Math.sin(rad) * rInner,
    x2: 30 + Math.cos(rad) * rOuter,
    y2: 30 + Math.sin(rad) * rOuter,
    isMajor,
  };
});

export function VisualTimer({
  style,
  displaySeconds,
  progressRatio,
  isBreak = false,
  isCountUp = false,
  status = 'idle',
  label,
  onTogglePlayPause,
  onQuickExtend,
  canDecrease = true,
  isAnchored = false,
  disabled = false,
}: Props) {
  const clamped = Math.max(0, Math.min(1, progressRatio));
  const strokeColor = isBreak
    ? 'var(--win)'
    : status === 'paused'
      ? 'var(--text-muted)'
      : 'var(--accent)';
  const softTrack = 'var(--border-subtle)';
  const statusLabel =
    label ??
    (isBreak
      ? 'استراحة هادئة'
      : status === 'paused'
        ? 'متوقف مؤقتاً'
        : isCountUp
          ? 'وقت منقضٍ'
          : status === 'active'
            ? 'جلسة تركيز نشطة'
            : 'الوقت البصري');
  const dotClass =
    status === 'active' && !isBreak
      ? 'w-2 h-2 rounded-full shrink-0 animate-pulse motion-reduce:animate-none'
      : 'w-2 h-2 rounded-full shrink-0';

  const toggleAriaLabel =
    status === 'active'
      ? 'إيقاف المؤقت مؤقتاً'
      : status === 'paused'
        ? 'استئناف المؤقت'
        : 'بدء المؤقت';

  const showQuickExtend =
    status === 'active' && !isBreak && !isCountUp && Boolean(onQuickExtend);

  const adjustHintSuffix = isAnchored
    ? ' (سيحوّل الجلسة لمؤقت يدوي)'
    : '';

  const extendChip = showQuickExtend ? (
    <div className="inline-flex items-center gap-1 shrink-0">
      <button
        type="button"
        disabled={!canDecrease}
        onClick={() => onQuickExtend?.(-300)}
        aria-label={`إنقاص 5 دقائق${adjustHintSuffix}`}
        title={`إنقاص 5 دقائق من الجلسة الحالية${adjustHintSuffix}`}
        className="pressable min-h-[34px] min-w-[44px] px-2 py-1 rounded-lg surface-card hover:border-[var(--accent-border)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] tabular-nums disabled:opacity-35 disabled:pointer-events-none smooth-t"
      >
        -٥ د
      </button>
      <button
        type="button"
        onClick={() => onQuickExtend?.(300)}
        aria-label={`إضافة 5 دقائق${adjustHintSuffix}`}
        title={`إضافة 5 دقائق للجلسة الحالية${adjustHintSuffix}`}
        className="pressable min-h-[34px] min-w-[44px] px-2 py-1 rounded-lg surface-card hover:border-[var(--accent-border)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] tabular-nums smooth-t"
      >
        +٥ د
      </button>
    </div>
  ) : null;

  const compactToggle = onTogglePlayPause ? (
    <button
      type="button"
      disabled={disabled}
      onClick={onTogglePlayPause}
      aria-label={toggleAriaLabel}
      title={toggleAriaLabel}
      className="pressable min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg surface-card hover:border-[var(--accent-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-45 shrink-0"
    >
      {status === 'active' ? (
        <Pause className="w-3.5 h-3.5" />
      ) : (
        <Play className="w-3.5 h-3.5 ms-0.5" />
      )}
    </button>
  ) : null;

  if (style === VisualTimerStyle.BAR) {
    const widthPct = isCountUp ? 100 : Math.round(clamped * 100);
    return (
      <div className="w-full py-1 space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)] font-medium">
            {status !== 'idle' || isBreak ? (
              <span className={dotClass} style={{ background: strokeColor }} />
            ) : null}
            <span>{statusLabel}</span>
          </span>
          <div className="flex items-center gap-2">
            {extendChip}
            <span
              className="text-lg font-bold tabular-nums tracking-tight"
              style={{ color: isBreak ? 'var(--win-text)' : 'var(--text-primary)' }}
            >
              {formatTimerText(displaySeconds, false)}
            </span>
            {compactToggle}
          </div>
        </div>
        <div className="h-2.5 rounded-full overflow-hidden" style={{ background: 'var(--bg-input)' }}>
          <div
            style={{
              width: `${widthPct}%`,
              background: strokeColor,
            }}
            className="h-full rounded-full smooth-t"
          />
        </div>
      </div>
    );
  }

  if (style === VisualTimerStyle.MINIMAL) {
    return (
      <div className="flex flex-wrap items-center gap-2.5 py-1">
        {onTogglePlayPause ? (
          <button
            type="button"
            disabled={disabled}
            onClick={onTogglePlayPause}
            aria-label={toggleAriaLabel}
            title={toggleAriaLabel}
            className="pressable group flex items-center gap-2.5 px-2.5 py-1.5 -ms-2.5 rounded-xl hover:bg-[var(--bg-card)] disabled:opacity-50"
          >
            <span
              className={dotClass}
              style={{ background: strokeColor }}
            />
            <span
              className="text-xl font-bold tabular-nums"
              style={{ color: isBreak ? 'var(--win-text)' : 'var(--text-primary)' }}
            >
              {formatTimerText(displaySeconds, true)}
            </span>
            <span className="text-xs text-[var(--text-muted)]">{statusLabel}</span>
            <span className="text-[var(--text-muted)] group-hover:text-[var(--text-primary)] smooth-t">
              {status === 'active' ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
            </span>
          </button>
        ) : (
          <div className="flex items-center gap-2.5">
            <span
              className={dotClass}
              style={{ background: strokeColor }}
            />
            <div className="flex items-baseline gap-2">
              <span
                className="text-xl font-bold tabular-nums"
                style={{ color: isBreak ? 'var(--win-text)' : 'var(--text-primary)' }}
              >
                {formatTimerText(displaySeconds, true)}
              </span>
              <span className="text-xs text-[var(--text-muted)]">{statusLabel}</span>
            </div>
          </div>
        )}
        {extendChip}
      </div>
    );
  }

  // Default: DISK (Shrinking Visual Time-Timer Disk)
  const r = 22.5;
  const circumference = 2 * Math.PI * r;
  const dashOffset = isCountUp ? 0 : circumference * (1 - clamped);
  const showHalo = status === 'active' && !isBreak;

  const dialSvg = (
    <>
      {showHalo ? (
        <span
          aria-hidden="true"
          className="timer-breath absolute -inset-1 rounded-full pointer-events-none"
          style={{
            background: 'radial-gradient(circle, var(--accent-soft) 45%, transparent 72%)',
          }}
        />
      ) : null}
      <svg className="relative w-full h-full -rotate-90" viewBox="0 0 60 60" aria-hidden="true">
        {DIAL_TICKS.map((t) => (
          <line
            key={t.idx}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke="var(--text-muted)"
            strokeWidth={t.isMajor ? 1.1 : 0.7}
            strokeLinecap="round"
            opacity={t.isMajor ? 0.34 : 0.18}
          />
        ))}
        <circle
          cx="30"
          cy="30"
          r={r}
          fill="none"
          stroke={softTrack}
          strokeWidth="6"
        />
        <circle
          cx="30"
          cy="30"
          r={r}
          fill="none"
          stroke={strokeColor}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="smooth-t"
        />
      </svg>
      {onTogglePlayPause ? (
        <span
          aria-hidden="true"
          className="absolute flex items-center justify-center rounded-full text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] group-hover:scale-110 smooth-t"
        >
          {status === 'active' ? (
            <Pause className="w-4 h-4" />
          ) : (
            <Play className="w-4 h-4 ms-0.5" />
          )}
        </span>
      ) : null}
    </>
  );

  return (
    <div className="flex flex-wrap items-center gap-3.5 py-1">
      {onTogglePlayPause ? (
        <button
          type="button"
          disabled={disabled}
          onClick={onTogglePlayPause}
          aria-label={toggleAriaLabel}
          title={toggleAriaLabel}
          className="pressable group relative w-14 h-14 sm:w-16 sm:h-16 shrink-0 flex items-center justify-center rounded-full disabled:opacity-50"
        >
          {dialSvg}
        </button>
      ) : (
        <div className="relative w-14 h-14 sm:w-16 sm:h-16 shrink-0 flex items-center justify-center">
          {dialSvg}
        </div>
      )}
      <div className="space-y-1">
        <div className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
          {status !== 'idle' || isBreak ? (
            <span className={dotClass} style={{ background: strokeColor }} />
          ) : null}
          <span>{statusLabel}</span>
        </div>
        <div className="flex items-center gap-2.5">
          <div
            className="text-xl sm:text-2xl font-bold tabular-nums leading-none"
            style={{ color: isBreak ? 'var(--win-text)' : 'var(--text-primary)' }}
          >
            {formatTimerText(displaySeconds, false)}
          </div>
          {extendChip}
        </div>
      </div>
    </div>
  );
}
