'use client';

import { TaskBucket, TaskDto } from '@adhd-sec-brain/shared';
import { Check, Pause, Play, Sparkles } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';

interface Props {
  nowTask: TaskDto | null;
  upcomingHoursLabel: string | null;
  timerRunning: boolean;
  onToggleTimer: (running: boolean) => void;
  onStuck: (taskId: string) => Promise<void>;
  onDrifted: (distractionText?: string) => Promise<void>;
  onOpenClose10: (taskId: string) => Promise<void>;
  onToggleMicroStep: (taskId: string, stepId: string, isDone: boolean) => Promise<void>;
  onCompleteTask: (taskId: string) => Promise<void>;
}

const DEFAULT_SECONDS = 120;

export function NowFocusMonolith({
  nowTask,
  upcomingHoursLabel,
  timerRunning,
  onToggleTimer,
  onStuck,
  onDrifted,
  onOpenClose10,
  onToggleMicroStep,
  onCompleteTask,
}: Props) {
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_SECONDS);
  const [close10Open, setClose10Open] = useState(false);
  const [driftedOpen, setDriftedOpen] = useState(false);
  const [distractionText, setDistractionText] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);

  useEffect(() => {
    setSecondsLeft(DEFAULT_SECONDS);
    setClose10Open(false);
    setDriftedOpen(false);
    setDistractionText('');
    onToggleTimer(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowTask?.id]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    if (timerRunning && secondsLeft === 0) {
      onToggleTimer(false);
    }
  }, [timerRunning, secondsLeft, onToggleTimer]);

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - secondsLeft / DEFAULT_SECONDS);

  if (!nowTask) {
    return (
      <section className="focus-monolith rounded-3xl p-7 sm:p-10 text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] text-xs text-[#C8BFC3]">
          <span className="w-2 h-2 rounded-full bg-[#34A876]" />
          <span>الذهن صافٍ الآن</span>
        </div>
        <h1 className="font-ruqaa text-2xl sm:text-3xl font-bold text-[#FAF6F8]">
          لا توجد مهمة نشطة حالياً
        </h1>
        <p className="text-sm text-[#9E9398] max-w-md mx-auto leading-relaxed">
          فرّغ أي فكرة تدور في رأسك في الشريط بالأعلى، وسأستخرج لك خطوة بداية مدتها دقيقتان فقط.
        </p>
      </section>
    );
  }

  const wrapUpSteps = nowTask.wrapUpSteps ?? [];
  const allWrapUpDone = wrapUpSteps.length === 3 && wrapUpSteps.every((s) => s.isDone);

  const handleStuckClick = async () => {
    setBusyAction('stuck');
    try {
      await onStuck(nowTask.id);
    } finally {
      setBusyAction(null);
    }
  };

  const handleClose10Click = async () => {
    const nextOpen = !close10Open;
    setClose10Open(nextOpen);
    if (nextOpen && wrapUpSteps.length === 0) {
      setBusyAction('close10');
      try {
        await onOpenClose10(nowTask.id);
      } finally {
        setBusyAction(null);
      }
    }
  };

  const handleDriftedSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusyAction('drifted');
    try {
      await onDrifted(distractionText);
      setDistractionText('');
      setDriftedOpen(false);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <section
      className={`focus-monolith ${timerRunning ? 'focus-monolith-active' : ''} rounded-3xl p-6 sm:p-9 space-y-7 smooth-t`}
    >
      {/* Top Status Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-[#E12D48]" />
          <span className="text-xs font-bold tracking-wide text-[#FDA4AF]">الآن فقط</span>
          {nowTask.goalTitle ? (
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/[0.06] text-[#E6DDE1]">
              من هدف: {nowTask.goalTitle}
            </span>
          ) : null}
          {upcomingHoursLabel ? (
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#E09F3E]/12 text-[#E9B45D]">
              {upcomingHoursLabel}
            </span>
          ) : null}
        </div>

        {/* SVG Ring Countdown */}
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold tabular-nums text-[#D8CFD3]">
            {formatTimer(secondsLeft)}
          </span>
          <svg className="w-9 h-9 -rotate-90" viewBox="0 0 40 40" aria-hidden="true">
            <circle
              cx="20"
              cy="20"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="2.5"
            />
            <circle
              cx="20"
              cy="20"
              r={radius}
              fill="none"
              stroke="#E12D48"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="smooth-t"
            />
          </svg>
        </div>
      </div>

      {/* Hero Task Title (Aref Ruqaa Display) */}
      <h1 className="font-ruqaa text-2xl sm:text-[34px] font-bold leading-[1.65] text-[#FAF6F8]">
        {nowTask.title}
      </h1>

      {/* Task-Specific Save Point Resume Hint if present */}
      {nowTask.latestSavePoint ? (
        <div className="text-xs text-[#C2B8BD] bg-white/[0.03] rounded-xl px-3.5 py-2 border border-white/[0.05]">
          <span className="text-[#FDA4AF] font-semibold ms-1">توقفك السابق:</span>
          <span>{nowTask.latestSavePoint.recapText}</span>
        </div>
      ) : null}

      {/* Hairline Divider + 2-Min Entry Step */}
      <div className="pt-5 border-t border-white/[0.07] space-y-2">
        <div className="text-xs font-bold text-[#F47280] flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          <span>خطوة البداية (دقيقتان فقط)</span>
        </div>
        <p className="text-base sm:text-lg font-medium leading-relaxed text-[#EFE9EC]">
          {nowTask.entryStep}
        </p>
      </div>

      {/* Primary Spark CTA + Quiet 3 Rescue Links */}
      <div className="space-y-4 pt-1">
        <button
          type="button"
          onClick={() => {
            if (secondsLeft === 0) setSecondsLeft(DEFAULT_SECONDS);
            onToggleTimer(!timerRunning);
          }}
          className="w-full crimson-cta py-3.5 px-6 rounded-2xl text-sm sm:text-base font-bold smooth-t flex items-center justify-center gap-2"
        >
          {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          <span>
            {timerRunning ? 'إيقاف مؤقت — ألتقط أنفاسي' : 'ابدأ الدقيقتين الآن'}
          </span>
        </button>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={busyAction === 'stuck'}
              onClick={handleStuckClick}
              className="px-3 py-1.5 rounded-xl text-[#C8BFC3] hover:text-white hover:bg-white/[0.06] smooth-t disabled:opacity-50"
            >
              {busyAction === 'stuck' ? 'جاري التصغير...' : 'عالق؟ صغّرها'}
            </button>
            <span className="text-white/15">•</span>
            <button
              type="button"
              onClick={() => setDriftedOpen((v) => !v)}
              className={`px-3 py-1.5 rounded-xl smooth-t ${
                driftedOpen
                  ? 'bg-[#E09F3E]/15 text-[#F4C97A]'
                  : 'text-[#C8BFC3] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              تشتّت
            </button>
          </div>

          <button
            type="button"
            onClick={handleClose10Click}
            className={`px-3.5 py-1.5 rounded-xl font-semibold smooth-t ${
              close10Open
                ? 'bg-[#E12D48]/18 text-[#FDA4AF]'
                : 'text-[#FDA4AF] hover:bg-[#E12D48]/10'
            }`}
          >
            {busyAction === 'close10' ? 'جاري التجهيز...' : 'إقفال آخر ١٠٪ ▾'}
          </button>
        </div>
      </div>

      {/* Inline 1-line Distraction Capture on Drifted */}
      {driftedOpen ? (
        <form
          onSubmit={handleDriftedSubmit}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setDriftedOpen(false);
          }}
          className="pt-4 border-t border-white/[0.07] flex items-center gap-2"
        >
          <input
            autoFocus
            type="text"
            value={distractionText}
            onChange={(e) => setDistractionText(e.target.value)}
            placeholder="ما الذي شد انتباهك؟ (اتركه فارغاً واضغط Enter للرجوع بهدوء فقط)"
            className="flex-1 bg-black/25 border border-white/10 focus:border-[#E09F3E]/60 rounded-xl px-3 py-2 text-xs text-[#F4EFF1] outline-none placeholder:text-[#7E7479]"
          />
          <button
            type="submit"
            disabled={busyAction === 'drifted'}
            className="px-3.5 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-[#F4EFF1]"
          >
            اركن وارجع
          </button>
        </form>
      ) : null}

      {/* Progressive Disclosure: Close 10% (3 Rapid Checkboxes) */}
      {close10Open ? (
        <div className="pt-5 border-t border-white/[0.08] space-y-3">
          <div className="text-xs font-semibold text-[#B8AEB3]">
            ٣ خطوات سريعة لإقفال المهمة وإغلاق الملف:
          </div>
          <div className="space-y-1.5">
            {wrapUpSteps.map((step) => (
              <button
                key={step.id}
                type="button"
                onClick={() => onToggleMicroStep(nowTask.id, step.id, !step.isDone)}
                className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-white/[0.04] text-start smooth-t"
              >
                <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center border smooth-t text-xs font-bold shrink-0 ${
                    step.isDone
                      ? 'bg-[#34A876] border-[#34A876] text-[#0D1A14] check-pop'
                      : 'border-white/25'
                  }`}
                >
                  {step.isDone ? <Check className="w-3.5 h-3.5" /> : null}
                </span>
                <span
                  className={`text-sm ${
                    step.isDone ? 'line-through text-[#7E7479]' : 'text-[#EFE9EC]'
                  }`}
                >
                  {step.label}
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onCompleteTask(nowTask.id)}
            className={`w-full py-2.5 rounded-xl text-xs font-bold smooth-t ${
              allWrapUpDone
                ? 'bg-[#34A876] hover:bg-[#3EBC86] text-[#0B1912] check-pop'
                : 'bg-white/[0.06] hover:bg-white/[0.12] text-[#EFE9EC]'
            }`}
          >
            {allWrapUpDone
              ? '✓ أتممت آخر ١٠٪ — انتقل للمهمة التالية'
              : '✓ إنهاء المهمة الآن'}
          </button>
        </div>
      ) : null}
    </section>
  );
}
