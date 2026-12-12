'use client';

import { FocusStatsDto, TaskDto } from '@adhd-sec-brain/shared';
import { CheckCircle2, Flame, Moon, X } from 'lucide-react';
import { FocusStatsPanel } from './focus-stats-panel';

interface Props {
  open: boolean;
  stats: FocusStatsDto | null;
  doneToday: TaskDto[];
  hasPendingNightBrief: boolean;
  onClose: () => void;
  onUndoDoneTask: (task: TaskDto) => Promise<void>;
  onOpenNightBrief: () => void;
}

export function PulseDrawer({
  open,
  stats,
  doneToday,
  hasPendingNightBrief,
  onClose,
  onUndoDoneTask,
  onOpenNightBrief,
}: Props) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 backdrop-blur-sm flex justify-end"
      style={{ background: 'var(--modal-backdrop)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full surface-panel p-5 sm:p-6 space-y-5 overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Flame className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span>نبض التركيز وإنجازات اليوم</span>
          </h2>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenNightBrief();
          }}
          className="w-full rounded-2xl p-3 border flex items-center justify-between gap-2 text-xs smooth-t"
          style={{
            background: 'var(--win-soft)',
            borderColor: 'var(--win-border)',
            color: 'var(--win-text)',
          }}
        >
          <span className="flex items-center gap-2 font-bold">
            <Moon className="w-4 h-4" />
            <span>
              {hasPendingNightBrief
                ? 'تعديل خطة غدٍ (جاهزة للفجر)'
                : 'إغلاق المساء — جهّز خطوة غدٍ'}
            </span>
          </span>
          <span className="text-[11px] opacity-80">فتح ↗</span>
        </button>

        {doneToday.length > 0 ? (
          <div className="space-y-2">
            <div
              className="text-xs font-bold flex items-center gap-1.5"
              style={{ color: 'var(--win-text)' }}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>ما أنجزته اليوم ({doneToday.length})</span>
            </div>
            <div className="space-y-1.5">
              {doneToday.map((win) => (
                <div
                  key={win.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl surface-card text-xs"
                >
                  <span className="text-[var(--text-primary)] truncate">
                    ✓ {win.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => void onUndoDoneTask(win)}
                    className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
                  >
                    إرجاع
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <FocusStatsPanel stats={stats} />
      </div>
    </div>
  );
}
