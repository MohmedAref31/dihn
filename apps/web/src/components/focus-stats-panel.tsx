'use client';

import { FocusSessionStatus, FocusStatsDto } from '@adhd-sec-brain/shared';
import { Clock, Flame, Sparkles } from 'lucide-react';

interface Props {
  stats: FocusStatsDto | null;
}

function formatDurationAr(minutes: number): string {
  if (minutes < 60) return `${minutes} د`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h} س ${m} د` : `${h} س`;
}

export function FocusStatsPanel({ stats }: Props) {
  if (!stats) {
    return (
      <div className="py-6 text-center text-xs text-[var(--text-muted)]">
        جاري تحميل إيقاع التركيز...
      </div>
    );
  }

  const maxDayMinutes = Math.max(
    15,
    ...stats.last7Days.map((d) => d.minutes),
  );
  const maxGoalMinutes = Math.max(
    1,
    ...stats.byGoal.map((g) => g.minutes),
  );

  return (
    <div className="space-y-5">
      {/* Top Calm Metrics */}
      <div className="grid grid-cols-3 divide-x divide-x-reverse divide-[var(--border-subtle)] py-1 border-b border-[var(--border-subtle)] pb-4">
        <div className="px-2 space-y-1 text-center">
          <div className="text-xs text-[var(--text-muted)]">تركيز اليوم</div>
          <div className="text-lg font-bold tabular-nums text-[var(--text-primary)]">
            {formatDurationAr(stats.todayMinutes)}
          </div>
        </div>
        <div className="px-2 space-y-1 text-center">
          <div className="text-xs text-[var(--text-muted)]">جلسات اليوم</div>
          <div className="text-lg font-bold tabular-nums" style={{ color: 'var(--accent-text)' }}>
            {stats.todaySessionsCount}
          </div>
        </div>
        <div className="px-2 space-y-1 text-center">
          <div className="text-xs text-[var(--text-muted)]">أيام نشطة (٧)</div>
          <div className="text-lg font-bold tabular-nums" style={{ color: 'var(--win-text)' }}>
            {stats.activeDaysLast7}/٧
          </div>
        </div>
      </div>

      {/* Peak Focus Window */}
      {stats.peakWindowLabelAr ? (
        <div
          className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs"
          style={{
            background: 'var(--accent-soft)',
            borderColor: 'var(--accent-border)',
            color: 'var(--accent-text)',
          }}
        >
          <span className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>أعلى وقت لتركيزك: {stats.peakWindowLabelAr}</span>
          </span>
          {stats.isCurrentlyPeakWindow ? (
            <span
              className="text-xs px-2 py-0.5 rounded-full font-bold"
              style={{ background: 'var(--win)', color: 'var(--win-on)' }}
            >
              الآن!
            </span>
          ) : null}
        </div>
      ) : null}

      {/* 7-Day Calm Rhythm Bars */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span className="flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span>إيقاع آخر ٧ أيام</span>
          </span>
          <span>بلا أي ضغط سلاسل</span>
        </div>

        <div className="grid grid-cols-7 gap-1.5 items-end h-24 pt-2 border-b border-[var(--border-subtle)] pb-2">
          {stats.last7Days.map((day, idx) => {
            const pct =
              day.minutes > 0
                ? Math.max(12, Math.round((day.minutes / maxDayMinutes) * 100))
                : 4;
            const isToday = idx === stats.last7Days.length - 1;
            return (
              <div
                key={day.dateKey}
                title={`${day.labelAr}: ${day.minutes} دقيقة`}
                className="flex flex-col items-center gap-1.5 h-full justify-end"
              >
                <div className="w-full flex-1 flex items-end justify-center">
                  <div
                    style={{
                      height: `${pct}%`,
                      background:
                        day.minutes === 0
                          ? 'var(--border-subtle)'
                          : isToday
                            ? 'var(--accent)'
                            : 'var(--accent-border)',
                    }}
                    className="w-full max-w-[20px] rounded-t-md smooth-t"
                  />
                </div>
                <span
                  className="text-xs truncate max-w-full"
                  style={{
                    color: isToday ? 'var(--accent-text)' : 'var(--text-muted)',
                    fontWeight: isToday ? 700 : 400,
                  }}
                >
                  {day.labelAr}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Time by Goal */}
      {stats.byGoal.length > 0 ? (
        <div className="space-y-2">
          <div className="text-xs text-[var(--text-muted)]">توزيع التركيز على الأهداف</div>
          <div className="space-y-2">
            {stats.byGoal.slice(0, 4).map((g) => {
              const widthPct = Math.max(
                8,
                Math.round((g.minutes / maxGoalMinutes) * 100),
              );
              return (
                <div key={g.goalId ?? 'free'} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-primary)] truncate max-w-[190px]">
                      {g.goalTitle}
                    </span>
                    <span className="text-[var(--text-muted)] tabular-nums">
                      {formatDurationAr(g.minutes)} ({g.sessionsCount})
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden surface-input">
                    <div
                      style={{ width: `${widthPct}%`, background: 'var(--accent)' }}
                      className="h-full rounded-full"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Recent Sessions */}
      {stats.recentSessions.length > 0 ? (
        <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
          <div className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>آخر الجلسات</span>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {stats.recentSessions.slice(0, 4).map((s) => {
              const mins = Math.max(1, Math.round(s.actualSeconds / 60));
              return (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 py-2 px-1 text-xs"
                >
                  <span className="text-[var(--text-primary)] truncate">
                    {s.taskTitle ?? 'جلسة تركيز حرة'}
                  </span>
                  <span className="text-[var(--text-muted)] tabular-nums shrink-0">
                    {mins} د{' '}
                    {s.status === FocusSessionStatus.COMPLETED ? '✓' : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="text-center text-xs text-[var(--text-muted)] py-2">
          ابدأ أول شرارة دقيقتين ليبني ذِهن إيقاعك هنا تلقائياً.
        </div>
      )}
    </div>
  );
}
