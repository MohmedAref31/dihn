'use client';

import {
  FocusSessionDto,
  FocusSessionMode,
  FocusSessionStatus,
  MorningEnergy,
  TaskDto,
} from '@adhd-sec-brain/shared';
import {
  Bookmark,
  Check,
  Coffee,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { playGentleFocusChime } from '../lib/focus-chime';
import { ItemActionsMenu } from './item-actions-menu';

interface Props {
  nowTask: TaskDto | null;
  upcomingHoursLabel: string | null;
  activeSession: FocusSessionDto | null;
  focusDimmed: boolean;
  tunnelMode: boolean;
  morningEnergy?: MorningEnergy | null;
  onToggleTunnelMode: () => void;
  onSavePoint: (
    task: TaskDto,
    recapText: string,
    nextTwoMinStep: string,
  ) => Promise<void>;
  onStartSession: (
    mode: FocusSessionMode,
    plannedSeconds?: number,
    freeSession?: boolean,
  ) => Promise<void>;
  onPauseSession: (sessionId: string) => Promise<void>;
  onResumeSession: (sessionId: string) => Promise<void>;
  onExtendSession: (
    sessionId: string,
    opts: { addSeconds?: number; switchToOpen?: boolean },
  ) => Promise<void>;
  onFinishSession: (
    sessionId: string,
    opts?: { status?: FocusSessionStatus; overrideMinutes?: number },
  ) => Promise<void>;
  onStuck: (taskId: string) => Promise<void>;
  onDrifted: (distractionText?: string) => Promise<void>;
  onOpenClose10: (taskId: string) => Promise<void>;
  onToggleMicroStep: (
    taskId: string,
    stepId: string,
    isDone: boolean,
  ) => Promise<void>;
  onCompleteTask: (taskId: string) => Promise<void>;
  onUpdateTask: (
    taskId: string,
    payload: { title: string; entryStep: string; estimatedMinutes: number },
  ) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
}

const PRESETS: Array<{
  key: string;
  label: string;
  mode: FocusSessionMode;
  seconds?: number;
}> = [
  { key: 'spark', label: '٢ د شرارة', mode: FocusSessionMode.SPARK, seconds: 120 },
  { key: '15m', label: '١٥ د', mode: FocusSessionMode.TIMED, seconds: 900 },
  { key: '25m', label: '٢٥ د', mode: FocusSessionMode.TIMED, seconds: 1500 },
  { key: '45m', label: '٤٥ د', mode: FocusSessionMode.TIMED, seconds: 2700 },
  { key: 'open', label: 'مفتوح', mode: FocusSessionMode.OPEN },
];

const BREAK_SECONDS = 300;

export function NowFocusMonolith({
  nowTask,
  upcomingHoursLabel,
  activeSession,
  focusDimmed,
  tunnelMode,
  morningEnergy,
  onToggleTunnelMode,
  onSavePoint,
  onStartSession,
  onPauseSession,
  onResumeSession,
  onExtendSession,
  onFinishSession,
  onStuck,
  onDrifted,
  onOpenClose10,
  onToggleMicroStep,
  onCompleteTask,
  onUpdateTask,
  onDeleteTask,
}: Props) {
  const [selectedPresetKey, setSelectedPresetKey] = useState<string>('spark');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [muted, setMuted] = useState(false);
  const [breatherSeconds, setBreatherSeconds] = useState<number | null>(null);
  const [trimMinutesInput, setTrimMinutesInput] = useState<string>('45');

  const [close10Open, setClose10Open] = useState(false);
  const [driftedOpen, setDriftedOpen] = useState(false);
  const [frictionOpen, setFrictionOpen] = useState(false);
  const [breatheSeconds, setBreatheSeconds] = useState<number | null>(null);
  const [savePointOpen, setSavePointOpen] = useState(false);
  const [saveRecap, setSaveRecap] = useState('');
  const [saveNextStep, setSaveNextStep] = useState('');
  const [distractionText, setDistractionText] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editEntryStep, setEditEntryStep] = useState('');
  const [editMinutes, setEditMinutes] = useState('5');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const chimedSessionKeyRef = useRef<string | null>(null);

  useEffect(() => {
    setClose10Open(false);
    setDriftedOpen(false);
    setFrictionOpen(false);
    setBreatheSeconds(null);
    setSavePointOpen(false);
    setSaveRecap('');
    setSaveNextStep('');
    setDistractionText('');
    setEditing(false);
    setConfirmDelete(false);
  }, [nowTask?.id]);

  useEffect(() => {
    if (morningEnergy === MorningEnergy.HEAVY) {
      setSelectedPresetKey('spark');
    }
  }, [morningEnergy]);

  useEffect(() => {
    if (
      activeSession?.status !== FocusSessionStatus.ACTIVE &&
      breatherSeconds === null &&
      (breatheSeconds === null || breatheSeconds <= 0)
    ) {
      return;
    }
    const id = setInterval(() => {
      setNowMs(Date.now());
      setBreatherSeconds((prev) => {
        if (prev === null) return null;
        return prev <= 1 ? null : prev - 1;
      });
      setBreatheSeconds((prev) => {
        if (prev === null || prev <= 0) return prev;
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [activeSession?.status, breatherSeconds, breatheSeconds]);

  const elapsedSeconds = useMemo(() => {
    if (!activeSession) return 0;
    const endMs =
      activeSession.status === FocusSessionStatus.PAUSED && activeSession.pausedAt
        ? new Date(activeSession.pausedAt).getTime()
        : nowMs;
    const startMs = new Date(activeSession.startedAt).getTime();
    return Math.max(
      0,
      Math.floor((endMs - startMs) / 1000) - activeSession.totalPausedSeconds,
    );
  }, [activeSession, nowMs]);

  const plannedSeconds = activeSession?.plannedSeconds ?? null;
  const isTimed =
    Boolean(activeSession) &&
    activeSession?.mode !== FocusSessionMode.OPEN &&
    plannedSeconds !== null;

  const remainingSeconds = isTimed && plannedSeconds !== null
    ? Math.max(0, plannedSeconds - elapsedSeconds)
    : 0;

  const timedFinished =
    Boolean(activeSession) &&
    isTimed &&
    remainingSeconds === 0 &&
    activeSession?.status === FocusSessionStatus.ACTIVE;

  useEffect(() => {
    if (!activeSession || !timedFinished) return;
    const chimeKey = `${activeSession.id}:${activeSession.plannedSeconds ?? 0}`;
    if (chimedSessionKeyRef.current === chimeKey) return;
    chimedSessionKeyRef.current = chimeKey;
    if (!muted) {
      playGentleFocusChime();
    }
  }, [activeSession, timedFinished, muted]);

  const formatTimer = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) {
      return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const activePreset =
    PRESETS.find((p) => p.key === selectedPresetKey) ?? PRESETS[0];

  const displaySeconds =
    breatherSeconds !== null
      ? breatherSeconds
      : activeSession
        ? isTimed
          ? remainingSeconds
          : elapsedSeconds
        : activePreset.seconds ?? 0;

  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const progressRatio =
    breatherSeconds !== null
      ? breatherSeconds / BREAK_SECONDS
      : activeSession
        ? isTimed && plannedSeconds
          ? remainingSeconds / plannedSeconds
          : 1
        : 1;
  const dashOffset = circumference * (1 - Math.max(0, Math.min(1, progressRatio)));

  const handleStartPreset = async (free = false) => {
    setBreatherSeconds(null);
    setBusyAction('start');
    try {
      setNowMs(Date.now());
      await onStartSession(activePreset.mode, activePreset.seconds, free);
    } finally {
      setBusyAction(null);
    }
  };

  const handleStartSparkDirect = async () => {
    setBreatherSeconds(null);
    setFrictionOpen(false);
    setBreatheSeconds(null);
    setBusyAction('start');
    try {
      setNowMs(Date.now());
      await onStartSession(FocusSessionMode.SPARK, 120, false);
    } finally {
      setBusyAction(null);
    }
  };

  const handleTrimConfirm = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeSession) return;
    const mins = Math.max(1, Math.min(720, Number(trimMinutesInput) || 45));
    await onFinishSession(activeSession.id, {
      status: FocusSessionStatus.ENDED_EARLY,
      overrideMinutes: mins,
    });
  };

  // Calm Empty / Free Session Stage when no NowTask
  if (!nowTask) {
    return (
      <section
        className={`focus-monolith ${focusDimmed ? 'focus-monolith-active' : ''} rounded-2xl sm:rounded-3xl p-5 sm:p-9 space-y-4 sm:space-y-6 smooth-t`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] text-xs text-[#C8BFC3]">
            <span className="w-2 h-2 rounded-full bg-[#34A876]" />
            <span>الذهن صافٍ الآن</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold tabular-nums text-[#D8CFD3]">
              {formatTimer(displaySeconds)}
            </span>
            <svg className="w-9 h-9 -rotate-90" viewBox="0 0 40 40" aria-hidden="true">
              <circle cx="20" cy="20" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="2.5" />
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

        <div className="space-y-2">
          <h1 className="font-ruqaa text-2xl sm:text-3xl font-bold text-[#FAF6F8]">
            {activeSession ? 'جلسة تركيز حرة قيد التقدم' : 'لا توجد مهمة نشطة حالياً'}
          </h1>
          <p className="text-sm text-[#9E9398] leading-relaxed">
            فرّغ أي فكرة في الشريط بالأعلى، أو ابدأ جلسة تركيز حرة لحساب وقتك بهدوء.
          </p>
        </div>

        {!activeSession ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setSelectedPresetKey(p.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium smooth-t ${
                    selectedPresetKey === p.key
                      ? 'bg-[#E12D48]/20 text-[#FDA4AF] border border-[#E12D48]/40'
                      : 'bg-white/[0.04] text-[#9E9398] hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={busyAction === 'start'}
              onClick={() => void handleStartPreset(true)}
              className="w-full crimson-cta py-3.5 px-6 rounded-2xl text-sm font-bold smooth-t flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4" />
              <span>ابدأ جلسة تركيز حرة ({activePreset.label})</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {activeSession.status === FocusSessionStatus.ACTIVE ? (
              <button
                type="button"
                onClick={() => void onPauseSession(activeSession.id)}
                className="flex-1 py-3 px-4 rounded-2xl bg-white/[0.07] hover:bg-white/[0.12] text-sm font-semibold flex items-center justify-center gap-2"
              >
                <Pause className="w-4 h-4" />
                <span>إيقاف مؤقت</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void onResumeSession(activeSession.id)}
                className="flex-1 crimson-cta py-3 px-4 rounded-2xl text-sm font-bold flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" />
                <span>استئناف الجلسة</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                void onFinishSession(activeSession.id, {
                  status: FocusSessionStatus.COMPLETED,
                })
              }
              className="py-3 px-5 rounded-2xl bg-[#34A876]/20 hover:bg-[#34A876]/30 text-[#5EEAD4] text-sm font-bold flex items-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>حفظ وإنهاء</span>
            </button>
          </div>
        )}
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
      className={`focus-monolith ${focusDimmed ? 'focus-monolith-active' : ''} rounded-2xl sm:rounded-3xl p-4 sm:p-9 space-y-4 sm:space-y-6 smooth-t`}
    >
      {/* Top Status Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2.5 min-w-0">
          <span className="w-2 h-2 rounded-full bg-[#E12D48] shrink-0" />
          <span className="text-xs font-bold tracking-wide text-[#FDA4AF]">الآن فقط</span>
          {nowTask.goalTitle ? (
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/[0.06] text-[#E6DDE1] max-w-full truncate">
              من هدف: {nowTask.goalTitle}
            </span>
          ) : null}
          {nowTask.isRecurring ? (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/[0.06] text-[#FDA4AF]">
              ↻ يومي
            </span>
          ) : null}
          {upcomingHoursLabel ? (
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#E09F3E]/12 text-[#E9B45D]">
              {upcomingHoursLabel}
            </span>
          ) : null}
        </div>

        {/* Tunnel Mode + Actions Menu + Chime Mute + SVG Ring Countdown / Count-up */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTunnelMode}
            title={tunnelMode ? 'خروج من وضع النفق (Esc)' : 'وضع النفق — إخفاء كل ما عدا هذه المهمة'}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium smooth-t ${
              tunnelMode
                ? 'bg-[#E12D48]/20 text-[#FDA4AF] border border-[#E12D48]/35'
                : 'text-[#9E9398] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            {tunnelMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{tunnelMode ? 'خروج من النفق' : 'وضع النفق'}</span>
          </button>
          <ItemActionsMenu
            ariaLabel="خيارات المهمة"
            editLabel="تعديل المهمة"
            deleteLabel="حذف المهمة"
            onEdit={() => {
              setConfirmDelete(false);
              if (editing) {
                setEditing(false);
              } else {
                setEditTitle(nowTask.title);
                setEditEntryStep(nowTask.entryStep);
                setEditMinutes(String(nowTask.estimatedMinutes));
                setEditing(true);
              }
            }}
            onDelete={() => {
              setEditing(false);
              setConfirmDelete((v) => !v);
            }}
          />
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            title={muted ? 'تشغيل صوت التنبيه الهادئ' : 'كتم صوت التنبيه'}
            aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            className="p-1.5 rounded-lg text-[#9E9398] hover:text-white hover:bg-white/[0.05] smooth-t"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>

          <span className="text-sm font-semibold tabular-nums text-[#D8CFD3]">
            {breatherSeconds !== null
              ? `استراحة ${formatTimer(breatherSeconds)}`
              : formatTimer(displaySeconds)}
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
              stroke={breatherSeconds !== null ? '#34A876' : '#E12D48'}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="smooth-t"
            />
          </svg>
        </div>
      </div>

      {/* Inline Safe Delete Bar */}
      {confirmDelete ? (
        <div className="rounded-2xl p-3.5 bg-[#E12D48]/10 border border-[#E12D48]/25 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[#FAF6F8] font-medium">حذف هذه المهمة نهائياً؟</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busyAction === 'delete'}
              onClick={async () => {
                setBusyAction('delete');
                try {
                  await onDeleteTask(nowTask.id);
                  setConfirmDelete(false);
                } finally {
                  setBusyAction(null);
                }
              }}
              className="px-3 py-1.5 rounded-xl bg-[#E12D48] hover:bg-[#C8233C] text-white font-semibold disabled:opacity-50"
            >
              {busyAction === 'delete' ? 'جاري الحذف...' : 'نعم، احذف'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[#D8CFD3]"
            >
              إلغاء
            </button>
          </div>
        </div>
      ) : null}

      {/* Inline Task Edit Form or Display */}
      {editing ? (
        <form
          onSubmit={async (e: FormEvent) => {
            e.preventDefault();
            const title = editTitle.trim();
            const entryStep = editEntryStep.trim();
            if (!title || !entryStep) return;
            const parsedMin = Math.min(240, Math.max(1, Number(editMinutes) || 5));
            setBusyAction('edit');
            try {
              await onUpdateTask(nowTask.id, {
                title,
                entryStep,
                estimatedMinutes: parsedMin,
              });
              setEditing(false);
            } finally {
              setBusyAction(null);
            }
          }}
          className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-3"
        >
          <div className="space-y-1">
            <label className="block text-[11px] text-[#B8AEB3]">عنوان المهمة</label>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full bg-[#121012] border border-white/10 focus:border-[#E12D48]/60 rounded-xl px-3 py-2 text-sm text-[#FAF6F8] outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] text-[#B8AEB3]">خطوة البداية (دقيقتان)</label>
            <input
              type="text"
              value={editEntryStep}
              onChange={(e) => setEditEntryStep(e.target.value)}
              className="w-full bg-[#121012] border border-white/10 focus:border-[#E12D48]/60 rounded-xl px-3 py-2 text-xs text-[#EFE9EC] outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <label className="text-[#B8AEB3]">المدة التقديرية (دقيقة)</label>
              <input
                type="number"
                min={1}
                max={240}
                value={editMinutes}
                onChange={(e) => setEditMinutes(e.target.value)}
                className="w-20 bg-[#121012] border border-white/10 focus:border-[#E12D48]/60 rounded-xl px-2.5 py-1.5 text-xs text-[#FAF6F8] tabular-nums outline-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs text-[#D8CFD3]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={busyAction === 'edit' || !editTitle.trim() || !editEntryStep.trim()}
                className="px-3.5 py-1.5 rounded-xl bg-[#E12D48] hover:bg-[#C8233C] text-xs text-white font-semibold disabled:opacity-50"
              >
                {busyAction === 'edit' ? 'جاري الحفظ...' : 'حفظ'}
              </button>
            </div>
          </div>
        </form>
      ) : (
        <>
          {morningEnergy === MorningEnergy.HEAVY && !activeSession ? (
            <div className="rounded-xl px-3.5 py-2 bg-[#5EEAD4]/10 border border-[#5EEAD4]/25 text-xs text-[#99F6E4]">
              صباحك هادئ — خطوتك الأولى جاهزة، ابدأ بشرارة دقيقتين فقط.
            </div>
          ) : null}

          {/* Hero Task Title (Aref Ruqaa Display) */}
          <h1 className="font-ruqaa text-2xl sm:text-[34px] font-bold leading-[1.45] sm:leading-[1.65] text-[#FAF6F8]">
            {nowTask.title}
          </h1>

          {/* Task-Specific Save Point Resume Hint */}
          {nowTask.latestSavePoint ? (
            <div className="text-xs text-[#C2B8BD] bg-white/[0.03] rounded-xl px-3.5 py-2 border border-white/[0.05]">
              <span className="text-[#FDA4AF] font-semibold ms-1">توقفك السابق:</span>
              <span>{nowTask.latestSavePoint.recapText}</span>
            </div>
          ) : null}

          {/* Hairline Divider + 2-Min Entry Step */}
          <div className="pt-3.5 sm:pt-5 border-t border-white/[0.07] space-y-1.5 sm:space-y-2">
            <div className="text-xs font-bold text-[#F47280] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>خطوة البداية (دقيقتان فقط)</span>
            </div>
            <p className="text-[15px] sm:text-lg font-medium leading-snug sm:leading-relaxed text-[#EFE9EC]">
              {nowTask.entryStep}
            </p>
          </div>
        </>
      )}

      {/* Forgotten Open Session Confirmation (>3h) */}
      {activeSession?.needsDurationConfirm ? (
        <form
          onSubmit={handleTrimConfirm}
          className="rounded-2xl p-4 bg-[#E09F3E]/10 border border-[#E09F3E]/30 space-y-2.5 text-xs"
        >
          <div className="text-[#F4C97A] font-semibold">
            يبدو أن جلسة التركيز المفتوحة بقيت تعمل لأكثر من ٣ ساعات — كم دقيقة ركزت فعلاً؟
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={720}
              value={trimMinutesInput}
              onChange={(e) => setTrimMinutesInput(e.target.value)}
              className="w-24 bg-black/35 border border-white/15 rounded-xl px-3 py-1.5 text-white tabular-nums outline-none"
            />
            <span className="text-[#C8BFC3]">دقيقة</span>
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-xl bg-[#E12D48] text-white font-bold"
            >
              تأكيد وحفظ
            </button>
          </div>
        </form>
      ) : null}

      {/* Focus Session Controls */}
      <div className="space-y-3 sm:space-y-4">
        {breatherSeconds !== null ? (
          <div className="rounded-2xl p-4 bg-[#34A876]/12 border border-[#34A876]/30 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-[#5EEAD4]">
              <Coffee className="w-4 h-4" />
              <span>استراحة هادئة (لا تُحتسب في وقت التركيز) — خذ نفساً أو اشرب ماء.</span>
            </div>
            <button
              type="button"
              onClick={() => setBreatherSeconds(null)}
              className="px-3 py-1.5 rounded-xl bg-white/10 text-white font-semibold"
            >
              إنهاء الاستراحة
            </button>
          </div>
        ) : !activeSession ? (
          <div className="space-y-2.5 sm:space-y-3">
            {/* Calm Duration Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setSelectedPresetKey(p.key)}
                  className={`px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl text-xs font-medium smooth-t ${
                    selectedPresetKey === p.key
                      ? 'bg-[#E12D48]/20 text-[#FDA4AF] border border-[#E12D48]/40'
                      : 'bg-white/[0.04] text-[#9E9398] hover:text-[#EFE9EC]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={busyAction === 'start'}
              onClick={() => void handleStartPreset(false)}
              className="w-full crimson-cta py-3.5 px-6 rounded-2xl text-sm sm:text-base font-bold smooth-t flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4" />
              <span>
                {activePreset.key === 'spark'
                  ? 'ابدأ الدقيقتين الآن'
                  : `ابدأ جلسة تركيز (${activePreset.label})`}
              </span>
            </button>
          </div>
        ) : timedFinished ? (
          /* Spark -> Flow Post-Session Transition Strip */
          <div className="rounded-2xl p-4 bg-[#E12D48]/12 border border-[#E12D48]/35 space-y-3">
            <div className="text-xs font-bold text-[#FDA4AF]">
              ★ رائع! كسرت الجمود — اختر خطوتك بهدوء:
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <button
                type="button"
                onClick={() => void onExtendSession(activeSession.id, { addSeconds: 900 })}
                className="crimson-cta px-4 py-2 rounded-xl font-bold"
              >
                واصل +١٥ د
              </button>
              <button
                type="button"
                onClick={() => void onExtendSession(activeSession.id, { switchToOpen: true })}
                className="px-3.5 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-[#EFE9EC] font-medium"
              >
                وضع مفتوح
              </button>
              <button
                type="button"
                onClick={() => {
                  void onFinishSession(activeSession.id, {
                    status: FocusSessionStatus.COMPLETED,
                  });
                  setBreatherSeconds(BREAK_SECONDS);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#34A876]/15 hover:bg-[#34A876]/25 text-[#5EEAD4] font-medium"
              >
                استراحة ٥ د
              </button>
              <button
                type="button"
                onClick={() =>
                  void onFinishSession(activeSession.id, {
                    status: FocusSessionStatus.COMPLETED,
                  })
                }
                className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.10] text-[#C8BFC3]"
              >
                حفظ وإنهاء
              </button>
            </div>
          </div>
        ) : (
          /* Active / Paused Session Controls */
          <div className="flex flex-wrap items-center gap-2.5">
            {activeSession.status === FocusSessionStatus.ACTIVE ? (
              <button
                type="button"
                onClick={() => void onPauseSession(activeSession.id)}
                className="flex-1 min-w-[180px] py-3.5 px-5 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] text-sm font-bold text-[#FAF6F8] smooth-t flex items-center justify-center gap-2"
              >
                <Pause className="w-4 h-4" />
                <span>إيقاف مؤقت — ألتقط أنفاسي</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void onResumeSession(activeSession.id)}
                className="flex-1 min-w-[180px] crimson-cta py-3.5 px-5 rounded-2xl text-sm font-bold smooth-t flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" />
                <span>استئناف التركيز</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                void onFinishSession(activeSession.id, {
                  status: FocusSessionStatus.ENDED_EARLY,
                })
              }
              className="py-3.5 px-4 rounded-2xl bg-[#34A876]/18 hover:bg-[#34A876]/28 text-[#5EEAD4] text-xs font-bold smooth-t flex items-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>حفظ الدقائق وإنهاء</span>
            </button>
          </div>
        )}

        {/* Quiet 3-Action Rescue Strip */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 pt-0.5 text-xs">
          <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              disabled={busyAction === 'stuck'}
              onClick={() => {
                setFrictionOpen((v) => !v);
                setBreatheSeconds(null);
              }}
              className={`px-2 py-1 sm:px-3 sm:py-1.5 rounded-xl smooth-t disabled:opacity-50 ${
                frictionOpen
                  ? 'bg-[#E12D48]/15 text-[#FDA4AF]'
                  : 'text-[#C8BFC3] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              {busyAction === 'stuck' ? 'جاري التصغير...' : 'عالق؟'}
            </button>
            <span className="text-white/15">•</span>
            <button
              type="button"
              onClick={() => setDriftedOpen((v) => !v)}
              className={`px-2 py-1 sm:px-3 sm:py-1.5 rounded-xl smooth-t ${
                driftedOpen
                  ? 'bg-[#E09F3E]/15 text-[#F4C97A]'
                  : 'text-[#C8BFC3] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              تشتّت
            </button>
            <span className="text-white/15">•</span>
            <button
              type="button"
              onClick={() => {
                setSavePointOpen((v) => !v);
                if (!saveNextStep) setSaveNextStep(nowTask.entryStep);
              }}
              className={`px-2 py-1 sm:px-3 sm:py-1.5 rounded-xl smooth-t flex items-center gap-1 ${
                savePointOpen
                  ? 'bg-[#34A876]/15 text-[#5EEAD4]'
                  : 'text-[#C8BFC3] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Bookmark className="w-3 h-3" />
              <span>نقطة عودة</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleClose10Click}
            className={`px-2.5 py-1 sm:px-3.5 sm:py-1.5 rounded-xl font-semibold smooth-t ${
              close10Open
                ? 'bg-[#E12D48]/18 text-[#FDA4AF]'
                : 'text-[#FDA4AF] hover:bg-[#E12D48]/10'
            }`}
          >
            {busyAction === 'close10' ? 'جاري التجهيز...' : 'إقفال آخر ١٠٪ ▾'}
          </button>
        </div>
      </div>

      {/* 3-Choice Inline Friction Check */}
      {frictionOpen ? (
        <div className="pt-4 border-t border-white/[0.07] space-y-3 text-xs">
          <div className="text-[#D8CFD3] font-semibold">
            ما الذي يوقفك الآن؟ (اختر بدون حكم)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              disabled={busyAction === 'stuck'}
              onClick={async () => {
                await handleStuckClick();
              }}
              className="rounded-xl p-3 text-start bg-white/[0.04] hover:bg-[#E12D48]/15 border border-white/[0.08] space-y-1 smooth-t"
            >
              <div className="font-bold text-[#FAF6F8]">كبير عليّ / مش عارف أبدأ</div>
              <div className="text-[11px] text-[#9E9398]">تصغير خطوة البداية الآن</div>
            </button>

            <button
              type="button"
              onClick={() => setBreatheSeconds(10)}
              className="rounded-xl p-3 text-start bg-white/[0.04] hover:bg-[#E09F3E]/15 border border-white/[0.08] space-y-1 smooth-t"
            >
              <div className="font-bold text-[#FAF6F8]">مشتّت / رغبة هروب</div>
              <div className="text-[11px] text-[#9E9398]">وقفة ١٠ ثوانٍ لكسر الاندفاع</div>
            </button>

            <button
              type="button"
              onClick={() => {
                setFrictionOpen(false);
                setBreatheSeconds(null);
                setSavePointOpen(true);
                if (!saveNextStep) setSaveNextStep(nowTask.entryStep);
              }}
              className="rounded-xl p-3 text-start bg-white/[0.04] hover:bg-[#34A876]/15 border border-white/[0.08] space-y-1 smooth-t"
            >
              <div className="font-bold text-[#FAF6F8]">طاقتي منخفضة</div>
              <div className="text-[11px] text-[#9E9398]">احفظ نقطة عودة بلا ذنب</div>
            </button>
          </div>

          {breatheSeconds !== null ? (
            <div className="rounded-2xl p-3.5 bg-[#E09F3E]/10 border border-[#E09F3E]/25 flex flex-wrap items-center justify-between gap-2">
              <div className="text-[#F4C97A] leading-relaxed">
                {breatheSeconds > 0
                  ? `سمّيت الرغبة وهذا نصف الحل — خذ نفساً هادئاً (${breatheSeconds} ث)`
                  : 'انتهت العشر ثوانٍ — اختر خطوتك القادمة بهدوء:'}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setFrictionOpen(false);
                    setBreatheSeconds(null);
                    setDriftedOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-[#FAF6F8] font-semibold"
                >
                  اركن التشتيت
                </button>
                <button
                  type="button"
                  onClick={() => void handleStartSparkDirect()}
                  className="px-3 py-1.5 rounded-lg bg-[#E12D48] hover:bg-[#C8233C] text-white font-bold"
                >
                  ٢ د شرارة
                </button>
              </div>
            </div>
          ) : !activeSession ? (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void handleStartSparkDirect()}
                className="px-3 py-1.5 rounded-xl bg-[#E12D48]/18 hover:bg-[#E12D48]/28 text-[#FDA4AF] font-semibold"
              >
                جرّب ٢ د شرارة فقط
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Inline Compact Save Point Form */}
      {savePointOpen ? (
        <form
          onSubmit={async (e: FormEvent) => {
            e.preventDefault();
            setBusyAction('savePoint');
            try {
              const recap =
                saveRecap.trim() || `توقفت أثناء العمل على "${nowTask.title}"`;
              const nextStep = saveNextStep.trim() || nowTask.entryStep;
              await onSavePoint(nowTask, recap, nextStep);
              setSaveRecap('');
              setSavePointOpen(false);
            } finally {
              setBusyAction(null);
            }
          }}
          className="pt-4 border-t border-white/[0.07] space-y-2.5 text-xs"
        >
          <div className="font-semibold text-[#5EEAD4]">
            حفظ نقطة عودة — توقف بأمان وعد لاحقاً في ثانيتين:
          </div>
          <input
            type="text"
            value={saveRecap}
            onChange={(e) => setSaveRecap(e.target.value)}
            placeholder="أين وصلت بالضبط؟"
            className="w-full bg-black/25 border border-white/10 focus:border-[#34A876]/60 rounded-xl px-3 py-2 text-xs text-[#F4EFF1] outline-none placeholder:text-[#7E7479]"
          />
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={saveNextStep}
              onChange={(e) => setSaveNextStep(e.target.value)}
              placeholder="أول خطوة دقيقتين عند العودة..."
              className="flex-1 bg-black/25 border border-white/10 focus:border-[#34A876]/60 rounded-xl px-3 py-2 text-xs text-[#F4EFF1] outline-none placeholder:text-[#7E7479]"
            />
            <button
              type="submit"
              disabled={busyAction === 'savePoint'}
              className="px-3.5 py-2 rounded-xl bg-[#34A876] hover:bg-[#3EBC86] text-[#0B1912] font-bold shrink-0 disabled:opacity-50"
            >
              {busyAction === 'savePoint' ? '...' : 'حفظ'}
            </button>
          </div>
        </form>
      ) : null}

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
