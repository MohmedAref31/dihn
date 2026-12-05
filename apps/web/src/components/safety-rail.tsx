'use client';

import {
  CockpitBoardDto,
  FocusStatsDto,
  GoalDto,
  GoalHorizon,
  TaskDto,
} from '@adhd-sec-brain/shared';
import { FormEvent, useState } from 'react';
import { FocusStatsPanel } from './focus-stats-panel';

export type RailTab = 'today' | 'focus' | 'goals' | 'checkpoints' | 'parking' | 'later';

import { RecurrenceCadence } from '@adhd-sec-brain/shared';

interface Props {
  board: CockpitBoardDto;
  focusStats: FocusStatsDto | null;
  dimmed: boolean;
  activeTab: RailTab;
  onTabChange: (tab: RailTab) => void;
  onSavePoint: (
    task: TaskDto,
    recapText: string,
    nextTwoMinStep: string,
  ) => Promise<void>;
  onPromoteTaskToNow: (task: TaskDto) => Promise<void>;
  onPullLaterToToday: (task: TaskDto, swapTaskId?: string) => Promise<void>;
  onPromoteCapture: (captureId: string) => Promise<void>;
  onDeleteCapture: (captureId: string) => Promise<void>;
  onCreateGoal: (title: string, horizon: GoalHorizon, targetAt?: string | null) => Promise<void>;
  onGoalNextStep: (goalId: string) => Promise<void>;
  onSwapGoalToSpotlight: (pausedGoalId: string, spotlightGoalId?: string) => Promise<void>;
  onCompleteGoal: (goalId: string) => Promise<void>;
  onCreateRecurringStep: (
    goalId: string,
    title: string,
    cadence: RecurrenceCadence,
  ) => Promise<void>;
  onToggleRecurringStep: (
    goalId: string,
    stepId: string,
    isActive: boolean,
  ) => Promise<void>;
  onDeleteRecurringStep: (goalId: string, stepId: string) => Promise<void>;
}

export function SafetyRail({
  board,
  focusStats,
  dimmed,
  activeTab,
  onTabChange,
  onSavePoint,
  onPromoteTaskToNow,
  onPullLaterToToday,
  onPromoteCapture,
  onDeleteCapture,
  onCreateGoal,
  onGoalNextStep,
  onSwapGoalToSpotlight,
  onCompleteGoal,
  onCreateRecurringStep,
  onToggleRecurringStep,
  onDeleteRecurringStep,
}: Props) {
  const [saveOpen, setSaveOpen] = useState(false);
  const [recapInput, setRecapInput] = useState('');
  const [nextStepInput, setNextStepInput] = useState('');
  const [goalTitle, setGoalTitle] = useState('');
  const [goalHorizon, setGoalHorizon] = useState<GoalHorizon>(GoalHorizon.LONG);
  const [goalTarget, setGoalTarget] = useState('');
  const [busyGoalId, setBusyGoalId] = useState<string | null>(null);
  const [swapTargetForTask, setSwapTargetForTask] = useState<string | null>(null);
  const [swapTargetForGoal, setSwapTargetForGoal] = useState<string | null>(null);

  const tabs: Array<{ key: RailTab; label: string }> = [
    { key: 'today', label: `اليوم (${board.focusCapCount}/٣)` },
    {
      key: 'focus',
      label: focusStats ? `التركيز (${focusStats.todayMinutes} د)` : 'التركيز',
    },
    { key: 'goals', label: `الأهداف (${board.goals.spotlight.length}/٣)` },
    { key: 'checkpoints', label: `متابعة ٤٨س (${board.upcomingCheckpoints.length})` },
    { key: 'parking', label: `موقف الأفكار (${board.parkingLot.length})` },
    { key: 'later', label: `لاحقاً (${board.later.length})` },
  ];

  const handleSavePointSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!board.nowTask) return;
    const recap =
      recapInput.trim() || `توقفت أثناء العمل على "${board.nowTask.title}"`;
    const nextStep = nextStepInput.trim() || board.nowTask.entryStep;
    await onSavePoint(board.nowTask, recap, nextStep);
    setRecapInput('');
    setNextStepInput('');
    setSaveOpen(false);
  };

  const handleCreateGoalSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    const targetIso =
      goalHorizon === GoalHorizon.SHORT && goalTarget
        ? new Date(goalTarget).toISOString()
        : null;
    await onCreateGoal(goalTitle.trim(), goalHorizon, targetIso);
    setGoalTitle('');
    setGoalTarget('');
  };

  const handleGoalNext = async (goal: GoalDto) => {
    setBusyGoalId(goal.id);
    try {
      await onGoalNextStep(goal.id);
    } finally {
      setBusyGoalId(null);
    }
  };

  const [openRecurringGoalId, setOpenRecurringGoalId] = useState<string | null>(null);
  const [recurringTitle, setRecurringTitle] = useState('');
  const [recurringCadence, setRecurringCadence] = useState<RecurrenceCadence>(
    RecurrenceCadence.DAILY,
  );
  const [busyRecurringId, setBusyRecurringId] = useState<string | null>(null);

  const handleCreateRecurringSubmit = async (e: FormEvent, goalId: string) => {
    e.preventDefault();
    const trimmed = recurringTitle.trim();
    if (!trimmed) return;
    setBusyRecurringId(goalId);
    try {
      await onCreateRecurringStep(goalId, trimmed, recurringCadence);
      setRecurringTitle('');
      setRecurringCadence(RecurrenceCadence.DAILY);
      setOpenRecurringGoalId(null);
    } finally {
      setBusyRecurringId(null);
    }
  };

  const handleToggleRecurring = async (
    goalId: string,
    stepId: string,
    nextActive: boolean,
  ) => {
    setBusyRecurringId(stepId);
    try {
      await onToggleRecurringStep(goalId, stepId, nextActive);
    } finally {
      setBusyRecurringId(null);
    }
  };

  const handleDeleteRecurring = async (goalId: string, stepId: string) => {
    setBusyRecurringId(stepId);
    try {
      await onDeleteRecurringStep(goalId, stepId);
    } finally {
      setBusyRecurringId(null);
    }
  };

  return (
    <aside
      className={`safety-rail rounded-3xl p-5 sm:p-6 space-y-6 smooth-t ${
        dimmed ? 'opacity-40 hover:opacity-100' : 'opacity-100'
      }`}
    >
      {/* Save Point Anchor */}
      <div className="space-y-2.5 pb-5 border-b border-white/[0.07]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#FDA4AF]">
            نقطة العودة
            {board.latestWorkspaceSavePoint
              ? ` (${new Date(board.latestWorkspaceSavePoint.createdAt).toLocaleTimeString('ar-EG', {
                  hour: '2-digit',
                  minute: '2-digit',
                })})`
              : ''}
          </span>
          {board.nowTask ? (
            <button
              type="button"
              onClick={() => {
                setSaveOpen((v) => !v);
                if (!saveOpen && board.nowTask) {
                  setNextStepInput(board.nowTask.entryStep);
                }
              }}
              className="text-[11px] px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.10] text-[#E6DDE1] smooth-t"
            >
              احفظ موقفي الآن
            </button>
          ) : null}
        </div>

        <p className="text-xs sm:text-[13px] leading-relaxed text-[#C2B8BD]">
          {board.latestWorkspaceSavePoint
            ? `${board.latestWorkspaceSavePoint.recapText} — الخطوة الجاية: ${board.latestWorkspaceSavePoint.nextTwoMinStep}`
            : 'احفظ موقفي قبل الإغلاق أو التبديل لتعود خلال ٥ ثوانٍ بدون إرهاق الذاكرة.'}
        </p>

        {saveOpen && board.nowTask ? (
          <form onSubmit={handleSavePointSubmit} className="pt-2 space-y-2">
            <input
              autoFocus
              type="text"
              value={recapInput}
              onChange={(e) => setRecapInput(e.target.value)}
              placeholder="أين توقفت بجملة قصيرة؟"
              className="w-full bg-black/30 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-[#F4EFF1] outline-none placeholder:text-[#7E7479]"
            />
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={nextStepInput}
                onChange={(e) => setNextStepInput(e.target.value)}
                placeholder="الخطوة الجاية عند العودة (دقيقتين)"
                className="flex-1 bg-black/30 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-[#F4EFF1] outline-none placeholder:text-[#7E7479]"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-[#E12D48] text-white text-[11px] font-bold shrink-0"
              >
                حفظ
              </button>
            </div>
          </form>
        ) : null}
      </div>

      {/* Segmented Navigation */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => onTabChange(tab.key)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap smooth-t ${
                activeTab === tab.key
                  ? 'bg-[#E12D48]/18 text-[#FDA4AF]'
                  : 'text-[#8F858A] hover:text-[#D8CFD3] hover:bg-white/[0.04]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Today Queue */}
        {activeTab === 'today' ? (
          <div className="space-y-1.5">
            {board.todayQueue.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#7E7479]">
                قائمة الانتظار لليوم فارغة — يمكنك سحب مهمة من «لاحقاً» أو تفريغ فكرة جديدة.
              </div>
            ) : (
              board.todayQueue.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-xl hover:bg-white/[0.04] smooth-t"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#E12D48] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm text-[#ECE5E8] truncate flex items-center gap-1.5">
                        <span className="truncate">{task.title}</span>
                        {task.isRecurring ? (
                          <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded-full bg-white/[0.06] text-[#FDA4AF]">
                            ↻ يومي
                          </span>
                        ) : null}
                      </div>
                      <div className="text-[11px] text-[#847A7F]">
                        {task.estimatedMinutes} د{task.goalTitle ? ` • ${task.goalTitle}` : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPromoteTaskToNow(task)}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-[#E12D48]/25 hover:text-[#FDA4AF] text-[#C8BFC3] shrink-0 smooth-t"
                  >
                    الآن
                  </button>
                </div>
              ))
            )}
          </div>
        ) : null}

        {/* Tab: Focus Sessions & Rhythm */}
        {activeTab === 'focus' ? <FocusStatsPanel stats={focusStats} /> : null}

        {/* Tab 2: Life Goals (Short & Long + Spotlight Cap 3) */}
        {activeTab === 'goals' ? (
          <div className="space-y-4">
            <form onSubmit={handleCreateGoalSubmit} className="space-y-2">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  placeholder="أضف هدفاً (مثل: تعلم الإنجليزية / قراءة كتاب)"
                  className="flex-1 bg-black/25 border border-white/10 focus:border-[#E12D48]/50 rounded-xl px-3 py-2 text-xs text-[#F4EFF1] outline-none placeholder:text-[#786E73]"
                />
                <button
                  type="submit"
                  disabled={!goalTitle.trim()}
                  className="px-3 py-2 rounded-xl bg-[#E12D48] disabled:opacity-40 text-white text-xs font-bold shrink-0"
                >
                  إضافة
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => setGoalHorizon(GoalHorizon.LONG)}
                  className={`px-2.5 py-1 rounded-lg border ${
                    goalHorizon === GoalHorizon.LONG
                      ? 'border-[#E12D48]/50 bg-[#E12D48]/15 text-[#FDA4AF]'
                      : 'border-white/10 text-[#9E9398]'
                  }`}
                >
                  ممتد (أسابيع/شهور)
                </button>
                <button
                  type="button"
                  onClick={() => setGoalHorizon(GoalHorizon.SHORT)}
                  className={`px-2.5 py-1 rounded-lg border ${
                    goalHorizon === GoalHorizon.SHORT
                      ? 'border-[#E12D48]/50 bg-[#E12D48]/15 text-[#FDA4AF]'
                      : 'border-white/10 text-[#9E9398]'
                  }`}
                >
                  قصير (يوم/أسبوع)
                </button>
                {goalHorizon === GoalHorizon.SHORT ? (
                  <input
                    type="datetime-local"
                    value={goalTarget}
                    onChange={(e) => setGoalTarget(e.target.value)}
                    className="bg-black/30 border border-white/10 rounded-lg px-2 py-1 text-[11px] text-[#D8CFD3]"
                  />
                ) : null}
              </div>
            </form>

            <div className="space-y-2">
              {board.goals.spotlight.length === 0 ? (
                <div className="py-4 text-center text-xs text-[#7E7479]">
                  لا توجد أهداف نشطة بعد — أضف هدفاً قصيراً أو ممتداً بالأعلى.
                </div>
              ) : (
                board.goals.spotlight.map((g) => (
                  <div
                    key={g.id}
                    className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.05] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-[#EFE9EC]">{g.title}</div>
                        <div className="text-[11px] text-[#9E9398]">
                          {g.horizon === GoalHorizon.LONG ? 'هدف ممتد' : 'هدف قصير'} •{' '}
                          {g.completedStepsCount} خطوات منجزة
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onCompleteGoal(g.id)}
                        className="text-[11px] px-2 py-1 rounded-lg text-[#847A7F] hover:text-[#5EEAD4] hover:bg-white/[0.04]"
                      >
                        اكتمل ✓
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busyGoalId === g.id}
                        onClick={() => handleGoalNext(g)}
                        className="text-[11px] px-2.5 py-1 rounded-lg bg-[#E12D48]/15 hover:bg-[#E12D48]/25 text-[#FDA4AF] font-medium"
                      >
                        {busyGoalId === g.id ? 'جاري الاقتراح...' : '✦ اقترح الخطوة التالية'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (openRecurringGoalId === g.id) {
                            setOpenRecurringGoalId(null);
                          } else {
                            setOpenRecurringGoalId(g.id);
                            setRecurringTitle('');
                            setRecurringCadence(RecurrenceCadence.DAILY);
                          }
                        }}
                        className="text-[11px] px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] text-[#E6DDE1] font-medium"
                      >
                        + خطوة يومية
                      </button>
                    </div>

                    {g.recurringSteps.length > 0 ? (
                      <div className="mt-2.5 pt-2.5 border-t border-white/[0.06] space-y-1.5">
                        {g.recurringSteps.map((step) => (
                          <div
                            key={step.id}
                            className="flex items-center justify-between gap-2 text-xs bg-white/[0.03] rounded-lg px-2.5 py-1.5"
                          >
                            <div className="min-w-0 flex items-center gap-1.5">
                              <span className="text-[#FDA4AF] shrink-0">↻</span>
                              <span
                                className={`truncate ${
                                  step.isActive
                                    ? 'text-[#ECE5E8]'
                                    : 'text-[#847A7F] line-through'
                                }`}
                              >
                                {step.title}
                              </span>
                              <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-white/[0.05] text-[#B8AEB3]">
                                {step.cadence === RecurrenceCadence.WEEKDAYS
                                  ? 'أيام العمل'
                                  : 'يومياً'}
                              </span>
                              {step.completedToday ? (
                                <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300">
                                  أُنجزت اليوم ✓
                                </span>
                              ) : null}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={busyRecurringId === step.id}
                                onClick={() =>
                                  handleToggleRecurring(g.id, step.id, !step.isActive)
                                }
                                className="text-[10px] px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-[#D7CED2] disabled:opacity-50"
                              >
                                {step.isActive ? 'إيقاف' : 'استئناف'}
                              </button>
                              <button
                                type="button"
                                aria-label="حذف الخطوة اليومية"
                                disabled={busyRecurringId === step.id}
                                onClick={() => handleDeleteRecurring(g.id, step.id)}
                                className="text-[10px] px-1.5 py-0.5 rounded bg-white/[0.04] hover:bg-[#E12D48]/20 text-[#9B9196] hover:text-[#FDA4AF] disabled:opacity-50"
                              >
                                ✕
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {openRecurringGoalId === g.id ? (
                      <form
                        onSubmit={(e) => handleCreateRecurringSubmit(e, g.id)}
                        className="mt-2.5 pt-2.5 border-t border-white/[0.06] flex flex-wrap items-center gap-1.5"
                      >
                        <input
                          type="text"
                          value={recurringTitle}
                          onChange={(e) => setRecurringTitle(e.target.value)}
                          placeholder="خطوة يومية (مثلاً: مراجعة ٢٠ دقيقة)"
                          className="flex-1 min-w-[140px] bg-[#121012] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-[#F4EFF1] placeholder:text-[#6E656A] focus:outline-none focus:border-[#E12D48]/60"
                        />
                        <select
                          value={recurringCadence}
                          onChange={(e) =>
                            setRecurringCadence(e.target.value as RecurrenceCadence)
                          }
                          className="bg-[#121012] border border-white/10 rounded-lg px-2 py-1.5 text-xs text-[#ECE5E8] focus:outline-none focus:border-[#E12D48]/60"
                        >
                          <option value={RecurrenceCadence.DAILY}>يومياً</option>
                          <option value={RecurrenceCadence.WEEKDAYS}>أيام العمل</option>
                        </select>
                        <button
                          type="submit"
                          disabled={busyRecurringId === g.id || !recurringTitle.trim()}
                          className="text-[11px] px-2.5 py-1.5 rounded-lg bg-[#E12D48] hover:bg-[#C8233C] text-white font-medium disabled:opacity-50"
                        >
                          {busyRecurringId === g.id ? 'جاري الحفظ...' : 'حفظ'}
                        </button>
                      </form>
                    ) : null}
                  </div>
                ))
              )}
            </div>

            {board.goals.paused.length > 0 ? (
              <div className="pt-3 border-t border-white/[0.07] space-y-2">
                <div className="text-[11px] text-[#8E8388]">
                  على الرف (بهدوء حتى تخف القائمة):
                </div>
                {board.goals.paused.map((pg) => (
                  <div
                    key={pg.id}
                    className="flex flex-col gap-1.5 py-2 px-3 rounded-xl bg-white/[0.02]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-[#C8BFC3] truncate">{pg.title}</span>
                      {board.goals.spotlight.length < 3 ? (
                        <button
                          type="button"
                          onClick={() => onSwapGoalToSpotlight(pg.id)}
                          className="text-[11px] text-[#FDA4AF] hover:underline shrink-0"
                        >
                          تفعيل
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setSwapTargetForGoal((prev) => (prev === pg.id ? null : pg.id))
                          }
                          className="text-[11px] text-[#FDA4AF] hover:underline shrink-0"
                        >
                          بدّل مع هدف حالي
                        </button>
                      )}
                    </div>
                    {swapTargetForGoal === pg.id ? (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {board.goals.spotlight.map((sg) => (
                          <button
                            key={sg.id}
                            type="button"
                            onClick={() => {
                              setSwapTargetForGoal(null);
                              void onSwapGoalToSpotlight(pg.id, sg.id);
                            }}
                            className="text-[10px] px-2 py-1 rounded bg-white/[0.07] hover:bg-[#E12D48]/25 text-[#EFE9EC]"
                          >
                            مكان: {sg.title}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Tab 3: Upcoming 48h Checkpoints */}
        {activeTab === 'checkpoints' ? (
          <div className="space-y-1.5">
            {board.upcomingCheckpoints.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#7E7479]">
                لا توجد مواعيد قريبة خلال ٤٨ ساعة — مساحتك آمنة.
              </div>
            ) : (
              board.upcomingCheckpoints.map((cp) => (
                <div
                  key={`${cp.kind}-${cp.id}`}
                  className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-xl bg-white/[0.02]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-[#E09F3E] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm text-[#ECE5E8] truncate">{cp.title}</div>
                      <div className="text-[11px] text-[#E9B45D]">
                        {cp.kind === 'GOAL' ? 'هدف قصير' : 'مهمة'} • متبقي {cp.hoursRemaining} ساعة
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : null}

        {/* Tab 4: Lightweight Parking Lot */}
        {activeTab === 'parking' ? (
          <div className="space-y-1.5">
            {board.parkingLot.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#7E7479]">
                موقف الأفكار فارغ — أي تشتّت أو فكرة جانبية ستُحفظ هنا بأمان.
              </div>
            ) : (
              board.parkingLot.map((cap) => (
                <div
                  key={cap.id}
                  className="flex items-center justify-between gap-2 py-2.5 px-3 rounded-xl hover:bg-white/[0.04] smooth-t"
                >
                  <span className="text-sm text-[#ECE5E8] truncate">{cap.title}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onPromoteCapture(cap.id)}
                      className="text-[11px] px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-[#E12D48]/25 hover:text-[#FDA4AF] text-[#C8BFC3]"
                    >
                      حوّلها لمهمة
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCapture(cap.id)}
                      className="text-[11px] px-2 py-1 rounded-lg text-[#7E7479] hover:text-white"
                    >
                      حذف
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : null}

        {/* Tab 5: Later Queue */}
        {activeTab === 'later' ? (
          <div className="space-y-1.5">
            {board.later.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#7E7479]">
                قائمة لاحقاً فارغة.
              </div>
            ) : (
              board.later.map((task) => (
                <div
                  key={task.id}
                  className="py-2.5 px-3 rounded-xl hover:bg-white/[0.04] smooth-t space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm text-[#ECE5E8] truncate flex items-center gap-1.5">
                        <span className="truncate">{task.title}</span>
                        {task.isRecurring ? (
                          <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded-full bg-white/[0.06] text-[#FDA4AF]">
                            ↻ يومي
                          </span>
                        ) : null}
                      </div>
                      <div className="text-[11px] text-[#847A7F]">
                        {task.goalTitle ? `${task.goalTitle} • ` : ''}
                        {task.estimatedMinutes} د
                      </div>
                    </div>
                    {board.focusCapCount < 3 ? (
                      <button
                        type="button"
                        onClick={() => onPullLaterToToday(task)}
                        className="text-[11px] px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-[#E12D48]/25 hover:text-[#FDA4AF] text-[#C8BFC3] shrink-0"
                      >
                        اسحب لليوم
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setSwapTargetForTask((prev) =>
                            prev === task.id ? null : task.id,
                          )
                        }
                        className="text-[11px] px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-[#E12D48]/25 text-[#FDA4AF] shrink-0"
                      >
                        بدّل مع اليوم
                      </button>
                    )}
                  </div>
                  {swapTargetForTask === task.id ? (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {[board.nowTask, ...board.todayQueue]
                        .filter((x): x is TaskDto => Boolean(x))
                        .map((activeItem) => (
                          <button
                            key={activeItem.id}
                            type="button"
                            onClick={() => {
                              setSwapTargetForTask(null);
                              void onPullLaterToToday(task, activeItem.id);
                            }}
                            className="text-[10px] px-2 py-1 rounded bg-white/[0.07] hover:bg-[#E12D48]/25 text-[#EFE9EC]"
                          >
                            مكان: {activeItem.title}
                          </button>
                        ))}
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
