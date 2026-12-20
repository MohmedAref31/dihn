'use client';

import { VisualTimerStyle } from '@adhd-sec-brain/shared';

interface Props {
  style: VisualTimerStyle;
  displaySeconds: number;
  progressRatio: number; // 0 to 1 remaining
  isBreak?: boolean;
  isCountUp?: boolean;
  status?: 'idle' | 'active' | 'paused';
  label?: string;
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

export function VisualTimer({
  style,
  displaySeconds,
  progressRatio,
  isBreak = false,
  isCountUp = false,
  status = 'idle',
  label,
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
          <span
            className="text-lg font-bold tabular-nums tracking-tight"
            style={{ color: isBreak ? 'var(--win-text)' : 'var(--text-primary)' }}
          >
            {formatTimerText(displaySeconds, false)}
          </span>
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
      <div className="flex items-center gap-2.5 py-1">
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
    );
  }

  // Default: DISK (Shrinking Visual Time-Timer Disk)
  const r = 24;
  const circumference = 2 * Math.PI * r;
  const dashOffset = isCountUp ? 0 : circumference * (1 - clamped);

  return (
    <div className="flex items-center gap-3 py-1">
      <div className="relative w-14 h-14 sm:w-16 sm:h-16 shrink-0 flex items-center justify-center">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 60 60" aria-hidden="true">
          <circle
            cx="30"
            cy="30"
            r={r}
            fill="none"
            stroke={softTrack}
            strokeWidth="7"
          />
          <circle
            cx="30"
            cy="30"
            r={r}
            fill="none"
            stroke={strokeColor}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="smooth-t"
          />
        </svg>
      </div>
      <div className="space-y-1">
        <div className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
          {status !== 'idle' || isBreak ? (
            <span className={dotClass} style={{ background: strokeColor }} />
          ) : null}
          <span>{statusLabel}</span>
        </div>
        <div
          className="text-xl sm:text-2xl font-bold tabular-nums leading-none"
          style={{ color: isBreak ? 'var(--win-text)' : 'var(--text-primary)' }}
        >
          {formatTimerText(displaySeconds, false)}
        </div>
      </div>
    </div>
  );
}
