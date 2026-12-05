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
      <div className="py-6 text-center text-xs text-[#7E7479]">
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
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-white/[0.03] border border-white/[0.05] p-3 space-y-1">
          <div className="text-[11px] text-[#9E9398]">تركيز اليوم</div>
          <div className="text-lg font-bold tabular-nums text-[#FAF6F8]">
            {formatDurationAr(stats.todayMinutes)}
          </div>
        </div>
        <div className="rounded-2xl bg-white/[0.03] border border-white/[0.05] p-3 space-y-1">
          <div className="text-[11px] text-[#9E9398]">جلسات اليوم</div>
          <div className="text-lg font-bold tabular-nums text-[#FDA4AF]">
            {stats.todaySessionsCount}
          </div>
        </div>
        <div className="rounded-2xl bg-white/[0.03] border border-white/[0.05] p-3 space-y-1">
          <div className="text-[11px] text-[#9E9398]">أيام نشطة (٧)</div>
          <div className="text-lg font-bold tabular-nums text-[#5EEAD4]">
            {stats.activeDaysLast7}/٧
          </div>
        </div>
      </div>

      {/* Peak Focus Window */}
      {stats.peakWindowLabelAr ? (
        <div className="rounded-xl bg-[#E12D48]/10 border border-[#E12D48]/25 px-3 py-2 flex items-center gap-2 text-xs text-[#F9B4BA]">
          <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#E12D48]" />
          <span>أعلى وقت لتركيزك: {stats.peakWindowLabelAr}</span>
        </div>
      ) : null}

      {/* 7-Day Calm Rhythm Bars */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-[11px] text-[#9E9398]">
          <span className="flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-[#E12D48]" />
            <span>إيقاع آخر ٧ أيام</span>
          </span>
          <span>بلا أي ضغط سلاسل</span>
        </div>

        <div className="grid grid-cols-7 gap-1.5 items-end h-24 pt-2 px-1 rounded-2xl bg-black/20 border border-white/[0.04] p-2.5">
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
                    style={{ height: `${pct}%` }}
                    className={`w-full max-w-[20px] rounded-t-md smooth-t ${
                      day.minutes === 0
                        ? 'bg-white/[0.06]'
                        : isToday
                          ? 'bg-[#E12D48]'
                          : 'bg-[#E12D48]/55'
                    }`}
                  />
                </div>
                <span
                  className={`text-[10px] truncate max-w-full ${
                    isToday ? 'text-[#FDA4AF] font-bold' : 'text-[#847A7F]'
                  }`}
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
          <div className="text-[11px] text-[#9E9398]">توزيع التركيز على الأهداف</div>
          <div className="space-y-2">
            {stats.byGoal.slice(0, 4).map((g) => {
              const widthPct = Math.max(
                8,
                Math.round((g.minutes / maxGoalMinutes) * 100),
              );
              return (
                <div key={g.goalId ?? 'free'} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#ECE5E8] truncate max-w-[190px]">
                      {g.goalTitle}
                    </span>
                    <span className="text-[#9E9398] tabular-nums">
                      {formatDurationAr(g.minutes)} ({g.sessionsCount})
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/[0.05] overflow-hidden">
                    <div
                      style={{ width: `${widthPct}%` }}
                      className="h-full rounded-full bg-[#E12D48]/80"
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
        <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
          <div className="text-[11px] text-[#9E9398] flex items-center gap-1.5">
            <Clock className="w-3 h-3" />
            <span>آخر الجلسات</span>
          </div>
          {stats.recentSessions.slice(0, 4).map((s) => {
            const mins = Math.max(1, Math.round(s.actualSeconds / 60));
            return (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-xl bg-white/[0.02] text-xs"
              >
                <span className="text-[#ECE5E8] truncate">
                  {s.taskTitle ?? 'جلسة تركيز حرة'}
                </span>
                <span className="text-[#9E9398] tabular-nums shrink-0">
                  {mins} د{' '}
                  {s.status === FocusSessionStatus.COMPLETED ? '✓' : ''}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center text-xs text-[#7E7479] py-2">
          ابدأ أول شرارة دقيقتين ليبني ذِهن إيقاعك هنا تلقائياً.
        </div>
      )}
    </div>
  );
}
