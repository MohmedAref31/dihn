'use client';

import {
  CoachingTone,
  EnergyState,
  NightBriefDto,
  StaleSweepAction,
  TaskDto,
} from '@adhd-sec-brain/shared';
import { Battery, BatteryCharging, Flame, Moon, Sparkles, Sun, X } from 'lucide-react';
import { useState } from 'react';
import {
  getEveningWindDownCopy,
  getReEntryMessage,
} from '../lib/coaching-copy';

interface Props {
  coachingTone: CoachingTone;
  currentEnergy: EnergyState;
  needsDailyLaunch: boolean;
  daysSinceLastActivity: number;
  staleTasks: TaskDto[];
  activeNightBrief: NightBriefDto | null;
  pendingNightBrief: NightBriefDto | null;
  nowTask: TaskDto | null;
  showEveningWindDown: boolean;
  doneTodayCount: number;
  todayFocusMinutes: number;
  onSelectEnergy: (energy: EnergyState) => Promise<void>;
  onSweepAllStale: (action: StaleSweepAction) => Promise<void>;
  onKeepSingleStale: (taskId: string) => Promise<void>;
  onParkSingleStale: (task: TaskDto) => Promise<void>;
  onLetGoSingleStale: (task: TaskDto) => Promise<void>;
  onDismissDailyLaunch: () => void;
  onDismissEvening: () => void;
  onOpenNightBrief: () => void;
  onStartSpark: () => Promise<void>;
}

const ENERGY_PILLS: Array<{
  value: EnergyState;
  label: string;
  Icon: typeof Battery;
}> = [
  { value: EnergyState.HEAVY, label: 'بطارية منخفضة', Icon: Battery },
  { value: EnergyState.STEADY, label: 'إيقاع هادئ', Icon: BatteryCharging },
  { value: EnergyState.FLOW, label: 'طاقة انطلاق', Icon: Flame },
];

export function DailyFlowBanner({
  coachingTone,
  currentEnergy,
  needsDailyLaunch,
  daysSinceLastActivity,
  staleTasks,
  activeNightBrief,
  pendingNightBrief,
  nowTask,
  showEveningWindDown,
  doneTodayCount,
  todayFocusMinutes,
  onSelectEnergy,
  onSweepAllStale,
  onKeepSingleStale,
  onParkSingleStale,
  onLetGoSingleStale,
  onDismissDailyLaunch,
  onDismissEvening,
  onOpenNightBrief,
  onStartSpark,
}: Props) {
  const [busySweep, setBusySweep] = useState(false);
  const [expandIndividual, setExpandIndividual] = useState(false);
  const [confirmLetGoAll, setConfirmLetGoAll] = useState(false);

  const handleSweep = async (action: StaleSweepAction) => {
    setBusySweep(true);
    try {
      await onSweepAllStale(action);
      setConfirmLetGoAll(false);
    } finally {
      setBusySweep(false);
    }
  };

  return (
    <div className="space-y-3">
      {needsDailyLaunch ? (
        <section className="rounded-2xl sm:rounded-3xl surface-card p-4 sm:p-5 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--win-text)' }}>
                <Sun className="w-3.5 h-3.5" />
                <span>بداية اليوم — بلا أي ذنب</span>
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                {getReEntryMessage(coachingTone, daysSinceLastActivity, staleTasks.length)}
              </p>
            </div>
            <button
              type="button"
              onClick={onDismissDailyLaunch}
              className="min-h-[34px] text-xs px-2.5 py-1 rounded-lg surface-card text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center gap-1 shrink-0"
            >
              <span>تخطي</span>
              <X className="w-3 h-3" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {ENERGY_PILLS.map(({ value, label, Icon }) => {
              const active = currentEnergy === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => void onSelectEnergy(value)}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium border smooth-t flex items-center gap-1.5"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'var(--bg-input)',
                    borderColor: active ? 'var(--accent-border)' : 'var(--border-subtle)',
                    color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                  }}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {activeNightBrief && nowTask ? (
            <div
              className="rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 border"
              style={{ background: 'var(--win-soft)', borderColor: 'var(--win-border)' }}
            >
              <div className="text-xs text-[var(--text-primary)]">
                <span className="font-bold" style={{ color: 'var(--win-text)' }}>
                  خطوتك المجهّزة من الأمس:{' '}
                </span>
                <span>{nowTask.title}</span>
              </div>
              <button
                type="button"
                onClick={() => void onStartSpark()}
                className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 border"
                style={{
                  background: 'var(--win-soft)',
                  borderColor: 'var(--win-border)',
                  color: 'var(--win-text)',
                }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>ابدأ دقيقتين</span>
              </button>
            </div>
          ) : null}

          {staleTasks.length > 0 ? (
            <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[var(--text-muted)]">
                  مهام سابقة ({staleTasks.length}): {staleTasks.slice(0, 2).map((t) => t.title).join(' • ')}
                  {staleTasks.length > 2 ? ` (+${staleTasks.length - 2})` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => setExpandIndividual((v) => !v)}
                  className="text-xs underline text-[var(--text-secondary)]"
                >
                  {expandIndividual ? 'إخفاء التفاصيل' : 'مراجعة واحدة بواحدة'}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 text-xs">
                <button
                  type="button"
                  disabled={busySweep}
                  onClick={() => void handleSweep(StaleSweepAction.MOVE_LATER)}
                  className="px-3 py-1.5 rounded-xl surface-input hover:border-[var(--accent-border)] font-medium"
                >
                  انقل الكل للاحقاً
                </button>
                <button
                  type="button"
                  disabled={busySweep}
                  onClick={() => void handleSweep(StaleSweepAction.ARCHIVE_TO_MEMORY)}
                  className="px-3 py-1.5 rounded-xl surface-input hover:border-[var(--accent-border)] font-medium"
                >
                  احفظها في الذاكرة
                </button>
                <button
                  type="button"
                  disabled={busySweep}
                  onClick={() => void handleSweep(StaleSweepAction.KEEP_TODAY)}
                  className="px-3 py-1.5 rounded-xl surface-input hover:border-[var(--accent-border)] font-medium"
                >
                  أبقِها لليوم
                </button>
                <button
                  type="button"
                  disabled={busySweep}
                  onClick={() => setConfirmLetGoAll((v) => !v)}
                  className="min-h-[34px] px-3 py-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-soft)] smooth-t"
                >
                  صفحة نظيفة (تخلَّ عنها)
                </button>
              </div>

              {confirmLetGoAll ? (
                <div
                  role="alert"
                  className="rounded-xl p-3 surface-danger flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <span className="font-medium">
                    التخلي عن {staleTasks.length} مهام سابقة؟ (يمكنك التراجع فور الحذف)
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={busySweep}
                      onClick={() => void handleSweep(StaleSweepAction.LET_GO)}
                      className="min-h-[34px] px-3 py-1.5 rounded-lg cta-danger font-bold disabled:opacity-50"
                    >
                      نعم، صفحة نظيفة
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmLetGoAll(false)}
                      className="min-h-[34px] px-3 py-1.5 rounded-lg surface-card text-[var(--text-secondary)]"
                    >
                      إلغاء
                    </button>
                  </div>
                </div>
              ) : null}

              {expandIndividual ? (
                <div className="space-y-1.5 pt-1">
                  {staleTasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 surface-input text-xs"
                    >
                      <span className="font-medium text-[var(--text-primary)] truncate max-w-[260px]">
                        {t.title}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void onKeepSingleStale(t.id)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg surface-card text-xs"
                        >
                          اليوم
                        </button>
                        <button
                          type="button"
                          onClick={() => void onParkSingleStale(t)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg surface-card text-xs"
                        >
                          الذاكرة
                        </button>
                        <button
                          type="button"
                          onClick={() => void onLetGoSingleStale(t)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs text-[var(--text-muted)] hover:text-[var(--danger-text)]"
                        >
                          اتركها
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {showEveningWindDown && !pendingNightBrief ? (
        <section
          className="rounded-2xl p-4 border flex flex-wrap items-center justify-between gap-3"
          style={{ background: 'var(--win-soft)', borderColor: 'var(--win-border)' }}
        >
          <div className="space-y-0.5 text-xs">
            <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--win-text)' }}>
              <Moon className="w-3.5 h-3.5" />
              <span>إغلاق المساء</span>
            </div>
            <p className="text-[var(--text-secondary)]">
              {getEveningWindDownCopy(coachingTone, doneTodayCount, todayFocusMinutes)}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenNightBrief}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold"
              style={{ background: 'var(--win)', color: 'var(--win-on)' }}
            >
              هيّئ أول خطوة لغدٍ
            </button>
            <button
              type="button"
              onClick={onDismissEvening}
              aria-label="تخطي إغلاق المساء"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
