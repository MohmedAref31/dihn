'use client';

import {
  AiKeyStatusDto,
  AiProviderName,
  AuthUserDto,
  BrainDumpResultDto,
  BrainDumpSource,
  CockpitBoardDto,
  FocusSessionMode,
  FocusSessionStatus,
  FocusStatsDto,
  GoalHorizon,
  GoalStatus,
  MorningEnergy,
  RecurrenceCadence,
  TaskBucket,
  TaskDto,
} from '@adhd-sec-brain/shared';
import { LogOut, Minimize2, Moon, Settings } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ApiError,
  clearStoredAuthToken,
  dihnApi,
  getStoredAuthToken,
} from '../lib/api-client';
import { AiSettingsModal } from './ai-settings-modal';
import { BrainDumpBar } from './brain-dump-bar';
import { NightBriefModal } from './night-brief-modal';
import { NowFocusMonolith } from './now-focus-monolith';
import { RailTab, SafetyRail } from './safety-rail';
import { ZeroShameWhisper } from './zero-shame-whisper';

interface ToastState {
  message: string;
  undo?: () => Promise<void>;
  action?: {
    label: string;
    run: () => Promise<void>;
  };
}

export function CockpitWorkspace() {
  const router = useRouter();
  const [board, setBoard] = useState<CockpitBoardDto | null>(null);
  const [focusStats, setFocusStats] = useState<FocusStatsDto | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUserDto | null>(null);
  const [aiKeys, setAiKeys] = useState<AiKeyStatusDto[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [nightBriefOpen, setNightBriefOpen] = useState(false);
  const [tunnelMode, setTunnelMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittingDump, setSubmittingDump] = useState(false);
  const [lastTriage, setLastTriage] = useState<BrainDumpResultDto | null>(null);
  const [activeTab, setActiveTab] = useState<RailTab>('today');
  const [toast, setToast] = useState<ToastState | null>(null);
  const [slowLoad, setSlowLoad] = useState(false);
  const lastSyncRef = useRef<number>(0);

  const refreshBoard = useCallback(async () => {
    if (!getStoredAuthToken()) {
      router.replace('/login');
      return;
    }

    try {
      const [nextBoard, nextStats, nextUser, nextKeys] = await Promise.all([
        dihnApi.getBoard(),
        dihnApi.getFocusStats(),
        dihnApi.getMe(),
        dihnApi.getAiKeys(),
      ]);
      setBoard(nextBoard);
      setFocusStats(nextStats);
      setCurrentUser(nextUser);
      setAiKeys(nextKeys);
      setErrorMsg(null);
      lastSyncRef.current = Date.now();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearStoredAuthToken();
        router.replace('/login');
        return;
      }
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر الاتصال بالخادم حالياً.',
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void refreshBoard();
  }, [refreshBoard]);

  useEffect(() => {
    if (!loading || board) {
      setSlowLoad(false);
      return;
    }
    const id = setTimeout(() => setSlowLoad(true), 3500);
    return () => clearTimeout(id);
  }, [loading, board]);

  useEffect(() => {
    const syncIfNeeded = () => {
      if (!getStoredAuthToken()) return;
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      if (Date.now() - lastSyncRef.current > 15_000) {
        void refreshBoard();
      }
    };
    document.addEventListener('visibilitychange', syncIfNeeded);
    window.addEventListener('focus', syncIfNeeded);
    return () => {
      document.removeEventListener('visibilitychange', syncIfNeeded);
      window.removeEventListener('focus', syncIfNeeded);
    };
  }, [refreshBoard]);

  useEffect(() => {
    if (!tunnelMode) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTunnelMode(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [tunnelMode]);

  useEffect(() => {
    if (tunnelMode && !board?.nowTask) {
      setTunnelMode(false);
    }
  }, [tunnelMode, board?.nowTask]);

  const handleLogout = () => {
    clearStoredAuthToken();
    router.replace('/login');
  };

  const showToast = useCallback(
    (
      message: string,
      undo?: () => Promise<void>,
      action?: ToastState['action'],
    ) => {
      setToast({ message, undo, action });
    },
    [],
  );

  const handleSubmitDump = async (rawText: string, source: BrainDumpSource) => {
    setSubmittingDump(true);
    try {
      const res = await dihnApi.submitBrainDump(rawText, source);
      setLastTriage(res);
      await refreshBoard();
      if (res.overflowedToLaterCount > 0) {
        showToast(
          `اليوم مكتمل (٣/٣) لحماية تركيزك — حُفظت ${res.overflowedToLaterCount} مهام في «لاحقاً».`,
        );
      } else {
        showToast('تم تفريغ الأفكار وترتيبها بهدوء.');
      }
    } finally {
      setSubmittingDump(false);
    }
  };

  const handleQuickMoveTask = async (task: TaskDto, nextBucket: TaskBucket) => {
    try {
      const swapWithTaskId =
        nextBucket === TaskBucket.TODAY && board && board.focusCapCount >= 3
          ? board.todayQueue[board.todayQueue.length - 1]?.id ?? board.nowTask?.id
          : undefined;
      await dihnApi.updateTask(task.id, { bucket: nextBucket, swapWithTaskId });
      await refreshBoard();
      showToast('تم تعديل تصنيف المهمة.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر نقل المهمة.');
    }
  };

  const handleStuck = async (taskId: string) => {
    const previousEntry = board?.nowTask?.entryStep;
    await dihnApi.shrinkEntryStep(taskId);
    await refreshBoard();
    showToast(
      'تم تصغير خطوة البداية لخطوة أخف.',
      previousEntry
        ? async () => {
            await dihnApi.updateTask(taskId, { entryStep: previousEntry });
            await refreshBoard();
          }
        : undefined,
    );
  };

  const handleDrifted = async (distractionText?: string) => {
    const res = await dihnApi.drifted(distractionText);
    await refreshBoard();
    if (res.parkedCapture) {
      setActiveTab('parking');
      const captureId = res.parkedCapture.id;
      showToast(res.refocusMessage, async () => {
        await dihnApi.deleteCapture(captureId);
        await refreshBoard();
      });
    } else {
      showToast(res.refocusMessage);
    }
  };

  const handleOpenClose10 = async (taskId: string) => {
    await dihnApi.openClose10(taskId);
    await refreshBoard();
  };

  const handleToggleMicroStep = async (
    taskId: string,
    stepId: string,
    isDone: boolean,
  ) => {
    await dihnApi.toggleMicroStep(taskId, stepId, isDone);
    await refreshBoard();
  };

  const handleCompleteTask = async (taskId: string) => {
    const completedTask =
      board?.nowTask?.id === taskId ? board.nowTask : null;
    const finishedTitle = completedTask?.title ?? 'المهمة';
    const linkedGoalId = completedTask?.goalId ?? null;
    const isLongGoal =
      linkedGoalId !== null &&
      Boolean(
        board?.goals.spotlight.some(
          (g) => g.id === linkedGoalId && g.horizon === GoalHorizon.LONG,
        ),
      );

    await dihnApi.updateTask(taskId, { bucket: TaskBucket.DONE });
    await refreshBoard();
    showToast(
      `أحسنت! أُنجزت "${finishedTitle}".`,
      async () => {
        await dihnApi.updateTask(taskId, { bucket: TaskBucket.NOW });
        await refreshBoard();
      },
      isLongGoal && linkedGoalId
        ? {
            label: '✦ اقترح الخطوة التالية',
            run: () => handleGoalNextStep(linkedGoalId),
          }
        : undefined,
    );
  };

  const handleSavePoint = async (
    task: TaskDto,
    recapText: string,
    nextTwoMinStep: string,
  ) => {
    await dihnApi.createSavePoint({
      taskId: task.id,
      recapText,
      nextTwoMinStep,
    });
    await refreshBoard();
    showToast('حُفظت نقطة العودة. يمكنك الإغلاق والعودة في أي وقت.');
  };

  const parkTaskWithUndo = async (task: TaskDto, message: string) => {
    const capture = await dihnApi.parkCapture(task.title);
    await dihnApi.updateTask(task.id, { bucket: TaskBucket.LET_GO });
    await refreshBoard();
    showToast(message, async () => {
      await dihnApi.deleteCapture(capture.id);
      try {
        await dihnApi.updateTask(task.id, { bucket: task.bucket });
      } catch {
        await dihnApi.updateTask(task.id, { bucket: TaskBucket.LATER });
      }
      await refreshBoard();
    });
  };

  const handleMoveToParking = async (task: TaskDto) => {
    setLastTriage((prev) =>
      prev
        ? {
            ...prev,
            createdTasks: prev.createdTasks.filter((t) => t.id !== task.id),
          }
        : null,
    );
    await parkTaskWithUndo(task, 'نُقلت إلى موقف الأفكار.');
  };

  const handleLinkGoal = async (taskId: string, goalId: string | null) => {
    await dihnApi.updateTask(taskId, { goalId });
    setLastTriage((prev) =>
      prev
        ? {
            ...prev,
            createdTasks: prev.createdTasks.map((t) =>
              t.id === taskId ? { ...t, goalId } : t,
            ),
          }
        : null,
    );
    await refreshBoard();
    showToast(goalId ? 'تم ربط المهمة بالهدف.' : 'تم فك ربط الهدف.');
  };

  const handlePromoteTaskToNow = async (task: TaskDto) => {
    await dihnApi.updateTask(task.id, { bucket: TaskBucket.NOW });
    await refreshBoard();
  };

  const handlePullLaterToToday = async (task: TaskDto, swapTaskId?: string) => {
    await dihnApi.updateTask(task.id, {
      bucket: TaskBucket.TODAY,
      swapWithTaskId: swapTaskId,
    });
    await refreshBoard();
    setActiveTab('today');
    showToast('تم نقل المهمة إلى اليوم.');
  };

  const handlePromoteCapture = async (captureId: string) => {
    await dihnApi.promoteCapture(captureId);
    await refreshBoard();
    showToast('تحولت الفكرة إلى مهمة مع خطوة بداية دقيقتين.');
  };

  const handleDeleteCapture = async (captureId: string) => {
    await dihnApi.deleteCapture(captureId);
    await refreshBoard();
    showToast('تمت إزالة الفكرة من موقف الأفكار.');
  };

  const handleParkCapture = async (input: string) => {
    const trimmed = input.trim();
    if (!trimmed) return;
    const isUrl = /^https?:\/\/\S+$/i.test(trimmed);
    await dihnApi.parkCapture(isUrl ? undefined : trimmed, isUrl ? trimmed : undefined);
    await refreshBoard();
    showToast('حُفظت في موقف الأفكار بهدوء.');
  };

  const handleSaveNightBrief = async (payload: {
    taskId?: string | null;
    firstMoveTitle?: string;
    morningEnergy: MorningEnergy;
  }) => {
    await dihnApi.upsertNightBrief(payload);
    await refreshBoard();
    showToast('حُفظت خطة غدٍ وستظهر عند الفجر (٤:٠٠ ص).');
  };

  const handleClearNightBrief = async () => {
    await dihnApi.deleteNightBrief();
    await refreshBoard();
    showToast('تم إلغاء خطة غدٍ.');
  };

  const handleCreateGoal = async (
    title: string,
    horizon: GoalHorizon,
    targetAt?: string | null,
  ) => {
    const created = await dihnApi.createGoal({ title, horizon, targetAt });
    await refreshBoard();
    if (created.status === GoalStatus.PAUSED) {
      showToast('الأهداف النشطة مكتملة (٣/٣) — وُضع الهدف الجديد على الرف بهدوء.');
    } else {
      showToast('تمت إضافة الهدف.');
    }
  };

  const handleGoalNextStep = async (goalId: string) => {
    await dihnApi.generateGoalNextStep(goalId);
    await refreshBoard();
    setActiveTab('later');
    showToast('أُضيفت الخطوة المقترحة في «لاحقاً» لحماية حد اليوم (٣/٣).');
  };

  const handleSwapGoalToSpotlight = async (
    pausedGoalId: string,
    spotlightGoalId?: string,
  ) => {
    await dihnApi.updateGoal(pausedGoalId, {
      status: GoalStatus.SPOTLIGHT,
      swapWithGoalId: spotlightGoalId,
    });
    await refreshBoard();
    showToast('تم تحديث الأهداف النشطة.');
  };

  const handleCompleteGoal = async (goalId: string) => {
    await dihnApi.updateGoal(goalId, { status: GoalStatus.COMPLETED });
    await refreshBoard();
    showToast('إنجاز رائع! اكتمل الهدف بنجاح.');
  };

  const runSafeMutation = async (
    action: () => Promise<void>,
    fallbackErrorMessage: string,
  ) => {
    try {
      await action();
    } catch (err) {
      await refreshBoard();
      if (err instanceof Error && err.message.toLowerCase().includes('not found')) {
        showToast('تم تحديث القائمة لأن هذا العنصر لم يعد موجوداً.');
        return;
      }
      showToast(err instanceof Error ? err.message : fallbackErrorMessage);
    }
  };

  const handleUpdateTask = async (
    taskId: string,
    payload: { title: string; entryStep: string; estimatedMinutes: number },
  ) => {
    await runSafeMutation(async () => {
      await dihnApi.updateTask(taskId, payload);
      await refreshBoard();
      showToast('تم تحديث المهمة.');
    }, 'تعذر تحديث المهمة.');
  };

  const handleDeleteTask = async (taskId: string) => {
    await runSafeMutation(async () => {
      await dihnApi.deleteTask(taskId);
      await refreshBoard();
      showToast('تم حذف المهمة بهدوء.');
    }, 'تعذر حذف المهمة.');
  };

  const handleUpdateGoal = async (
    goalId: string,
    payload: { title: string; horizon: GoalHorizon; targetAt?: string | null },
  ) => {
    await runSafeMutation(async () => {
      await dihnApi.updateGoal(goalId, payload);
      await refreshBoard();
      showToast('تم تحديث الهدف.');
    }, 'تعذر تحديث الهدف.');
  };

  const handleDeleteGoal = async (goalId: string) => {
    await runSafeMutation(async () => {
      await dihnApi.deleteGoal(goalId);
      await refreshBoard();
      showToast('تم حذف الهدف مع إبقاء مهامه محفوظةً لك.');
    }, 'تعذر حذف الهدف.');
  };

  const handleKeepYesterday = async (taskId: string) => {
    await dihnApi.updateTask(taskId, {});
    await refreshBoard();
    showToast('ثبّتنا المهمة لليوم بهدوء.');
  };

  const handleParkYesterday = async (task: TaskDto) => {
    await parkTaskWithUndo(task, 'نُقلت المهمة إلى «موقف الأفكار».');
  };

  const handleLetGoYesterday = async (task: TaskDto) => {
    const prevBucket = task.bucket;
    await dihnApi.updateTask(task.id, { bucket: TaskBucket.LET_GO });
    await refreshBoard();
    showToast('تم التخلي عنها بسلام. صفحة نظيفة.', async () => {
      await dihnApi.updateTask(task.id, { bucket: prevBucket });
      await refreshBoard();
    });
  };

  const handleStartSession = async (
    mode: FocusSessionMode,
    plannedSeconds?: number,
    freeSession = false,
  ) => {
    await dihnApi.startFocusSession({
      taskId: !freeSession ? board?.nowTask?.id : undefined,
      freeSession,
      mode,
      plannedSeconds,
    });
    await refreshBoard();
  };

  const handlePauseSession = async (sessionId: string) => {
    await dihnApi.pauseFocusSession(sessionId);
    await refreshBoard();
  };

  const handleResumeSession = async (sessionId: string) => {
    await dihnApi.resumeFocusSession(sessionId);
    await refreshBoard();
  };

  const handleExtendSession = async (
    sessionId: string,
    opts: { addSeconds?: number; switchToOpen?: boolean },
  ) => {
    await dihnApi.extendFocusSession(sessionId, opts);
    await refreshBoard();
    showToast('ممتاز! واصل الزخم — الجلسة مستمرة.');
  };

  const handleFinishSession = async (
    sessionId: string,
    opts?: { status?: FocusSessionStatus; overrideMinutes?: number },
  ) => {
    const finished = await dihnApi.finishFocusSession(sessionId, opts);
    await refreshBoard();
    if (finished.actualSeconds >= 60) {
      const mins = Math.max(1, Math.round(finished.actualSeconds / 60));
      showToast(`سُجّلت ${mins} دقيقة تركيز في إيقاعك اليوم.`);
    } else {
      showToast('تم إغلاق الجلسة (أقل من دقيقة لا يُحسب).');
    }
  };

  const handleCreateRecurringStep = async (
    goalId: string,
    title: string,
    cadence: RecurrenceCadence,
  ) => {
    await dihnApi.createRecurringStep(goalId, { title, cadence });
    await refreshBoard();
    showToast('أُضيفت الخطوة اليومية وستظهر تلقائياً في مساحتك.');
  };

  const handleToggleRecurringStep = async (
    goalId: string,
    stepId: string,
    isActive: boolean,
  ) => {
    await dihnApi.updateRecurringStep(goalId, stepId, { isActive });
    await refreshBoard();
    showToast(isActive ? 'تم استئناف الخطوة اليومية.' : 'تم إيقاف الخطوة اليومية مؤقتاً.');
  };

  const handleDeleteRecurringStep = async (goalId: string, stepId: string) => {
    await dihnApi.deleteRecurringStep(goalId, stepId);
    await refreshBoard();
    showToast('تم حذف الخطوة المتكررة.');
  };

  const handleSaveAiKey = async (provider: AiProviderName, apiKey: string) => {
    await dihnApi.saveAiKey(provider, apiKey);
    const updated = await dihnApi.getAiKeys();
    setAiKeys(updated);
    showToast('تم حفظ المفتاح وتشفيره بأمان لحسابك.');
  };

  const handleDeleteAiKey = async (provider: AiProviderName) => {
    await dihnApi.deleteAiKey(provider);
    const updated = await dihnApi.getAiKeys();
    setAiKeys(updated);
    showToast('تم حذف المفتاح.');
  };

  const upcomingForNow =
    board?.nowTask && board.upcomingCheckpoints
      ? board.upcomingCheckpoints.find(
          (c) => c.kind === 'TASK' && c.id === board.nowTask?.id,
        )
      : undefined;

  const isFocusDimmed =
    focusStats?.activeSession?.status === FocusSessionStatus.ACTIVE;
  const hasAnyAiKey = aiKeys.some((k) => k.configured);
  const inTunnel = Boolean(tunnelMode && board?.nowTask);
  const nightBriefCandidates = board
    ? [board.nowTask, ...board.todayQueue, ...board.later].filter(
        (t): t is TaskDto => Boolean(t),
      )
    : [];

  return (
    <main className="min-h-screen px-3 py-4 sm:px-8 sm:py-10">
      <div className="max-w-5xl mx-auto space-y-4 sm:space-y-7">
        {/* Top Identity + Brain Dump Capture (hidden in Tunnel Focus) */}
        {!inTunnel ? (
          <header className="space-y-3 sm:space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
              <div className="flex items-baseline gap-3">
                <span className="font-ruqaa text-2xl sm:text-3xl font-bold text-[#FAF6F8]">
                  ذِهن
                </span>
                <span className="text-xs text-[#9E9398]">مساعدك التنفيذي الخارجي</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8E8388]">
                {currentUser ? (
                  <span className="hidden sm:inline text-[#C8BFC3] px-2">
                    أهلاً، {currentUser.name}
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => setNightBriefOpen(true)}
                  title="إغلاق المساء — تهيئة أول خطوة لغدٍ"
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[#D8CFD3] smooth-t"
                >
                  <Moon className="w-3.5 h-3.5 text-[#5EEAD4]" />
                  <span>إغلاق المساء</span>
                  {board?.pendingNightBrief ? (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#5EEAD4]"
                      title="خطة غدٍ جاهزة"
                    />
                  ) : null}
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[#D8CFD3] smooth-t"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>مفاتيح AI</span>
                  {aiKeys.length > 0 && !hasAnyAiKey ? (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#E09F3E]"
                      title="أضف مفتاح AI مجاني لتحسين الترتيب"
                    />
                  ) : null}
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="تسجيل الخروج"
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-[#E12D48]/15 hover:text-[#FDA4AF] border border-white/[0.08] text-[#B8AEB3] smooth-t"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>خروج</span>
                </button>
                <kbd className="hidden md:inline px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] font-mono">
                  Ctrl+K
                </kbd>
              </div>
            </div>

            <BrainDumpBar
              isSubmitting={submittingDump}
              lastTriage={lastTriage}
              goals={
                board ? [...board.goals.spotlight, ...board.goals.paused] : []
              }
              onSubmitDump={handleSubmitDump}
              onDismissTriage={() => setLastTriage(null)}
              onQuickMoveTask={handleQuickMoveTask}
              onMoveToParking={handleMoveToParking}
              onLinkGoal={handleLinkGoal}
            />
          </header>
        ) : null}

        {errorMsg ? (
          <div className="rounded-2xl p-4 bg-[#E12D48]/12 border border-[#E12D48]/35 text-xs flex items-center justify-between gap-3">
            <span className="text-[#FDA4AF]">{errorMsg}</span>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void refreshBoard();
              }}
              className="px-3 py-1.5 rounded-lg bg-white/10 text-white font-semibold"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : null}

        {loading || !board ? (
          <div className="space-y-4">
            {slowLoad ? (
              <div className="rounded-2xl px-4 py-2.5 bg-white/[0.04] border border-white/10 text-xs text-[#C8BFC3] text-center">
                جاري إيقاظ الخادم بهدوء... قد يستغرق الأمر بضع ثوانٍ عند أول فتح.
              </div>
            ) : null}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8">
              <div className="lg:col-span-7 focus-monolith rounded-2xl sm:rounded-3xl h-72 sm:h-80 animate-pulse" />
              <div className="lg:col-span-5 safety-rail rounded-2xl sm:rounded-3xl h-72 sm:h-80 animate-pulse" />
            </div>
          </div>
        ) : inTunnel ? (
          <div className="max-w-2xl mx-auto min-h-[82vh] flex flex-col justify-center space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setTunnelMode(false)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs text-[#D8CFD3] smooth-t"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>خروج من النفق (Esc)</span>
              </button>
            </div>
            <NowFocusMonolith
              nowTask={board.nowTask}
              upcomingHoursLabel={
                upcomingForNow
                  ? `متابعة خلال ${upcomingForNow.hoursRemaining} ساعة`
                  : null
              }
              activeSession={focusStats?.activeSession ?? null}
              focusDimmed={Boolean(isFocusDimmed)}
              tunnelMode={true}
              morningEnergy={board.activeNightBrief?.morningEnergy ?? null}
              onToggleTunnelMode={() => setTunnelMode(false)}
              onSavePoint={handleSavePoint}
              onStartSession={handleStartSession}
              onPauseSession={handlePauseSession}
              onResumeSession={handleResumeSession}
              onExtendSession={handleExtendSession}
              onFinishSession={handleFinishSession}
              onStuck={handleStuck}
              onDrifted={handleDrifted}
              onOpenClose10={handleOpenClose10}
              onToggleMicroStep={handleToggleMicroStep}
              onCompleteTask={handleCompleteTask}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8 items-start">
            <div className="lg:col-span-7 space-y-3 sm:space-y-4">
              <NowFocusMonolith
                nowTask={board.nowTask}
                upcomingHoursLabel={
                  upcomingForNow
                    ? `متابعة خلال ${upcomingForNow.hoursRemaining} ساعة`
                    : null
                }
                activeSession={focusStats?.activeSession ?? null}
                focusDimmed={Boolean(isFocusDimmed)}
                tunnelMode={false}
                morningEnergy={board.activeNightBrief?.morningEnergy ?? null}
                onToggleTunnelMode={() => setTunnelMode(true)}
                onSavePoint={handleSavePoint}
                onStartSession={handleStartSession}
                onPauseSession={handlePauseSession}
                onResumeSession={handleResumeSession}
                onExtendSession={handleExtendSession}
                onFinishSession={handleFinishSession}
                onStuck={handleStuck}
                onDrifted={handleDrifted}
                onOpenClose10={handleOpenClose10}
                onToggleMicroStep={handleToggleMicroStep}
                onCompleteTask={handleCompleteTask}
                onUpdateTask={handleUpdateTask}
                onDeleteTask={handleDeleteTask}
              />

              <ZeroShameWhisper
                staleTasks={board.staleYesterday}
                onKeepToday={handleKeepYesterday}
                onParkTask={handleParkYesterday}
                onLetGo={handleLetGoYesterday}
              />
            </div>

            <div className="lg:col-span-5">
              <SafetyRail
                board={board}
                focusStats={focusStats}
                dimmed={Boolean(isFocusDimmed)}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                onSavePoint={handleSavePoint}
                onPromoteTaskToNow={handlePromoteTaskToNow}
                onPullLaterToToday={handlePullLaterToToday}
                onParkCapture={handleParkCapture}
                onPromoteCapture={handlePromoteCapture}
                onDeleteCapture={handleDeleteCapture}
                onCreateGoal={handleCreateGoal}
                onGoalNextStep={handleGoalNextStep}
                onSwapGoalToSpotlight={handleSwapGoalToSpotlight}
                onCompleteGoal={handleCompleteGoal}
                onUpdateTask={handleUpdateTask}
                onDeleteTask={handleDeleteTask}
                onUpdateGoal={handleUpdateGoal}
                onDeleteGoal={handleDeleteGoal}
                onCreateRecurringStep={handleCreateRecurringStep}
                onToggleRecurringStep={handleToggleRecurringStep}
                onDeleteRecurringStep={handleDeleteRecurringStep}
              />
            </div>
          </div>
        )}
      </div>

      <NightBriefModal
        open={nightBriefOpen}
        candidateTasks={nightBriefCandidates}
        pendingBrief={board?.pendingNightBrief ?? null}
        onClose={() => setNightBriefOpen(false)}
        onSave={handleSaveNightBrief}
        onClear={handleClearNightBrief}
      />

      <AiSettingsModal
        open={settingsOpen}
        keys={aiKeys}
        onClose={() => setSettingsOpen(false)}
        onSaveKey={handleSaveAiKey}
        onDeleteKey={handleDeleteAiKey}
      />

      {/* Non-Shaming Toast with Undo */}
      {toast ? (
        <div className="toast-in fixed bottom-5 start-5 end-5 sm:start-auto sm:end-6 sm:max-w-sm bg-[#231D21] border border-white/15 rounded-2xl px-4 py-3 shadow-2xl flex items-center justify-between gap-3 text-xs z-50">
          <span className="text-[#F4EFF1] leading-relaxed">{toast.message}</span>
          <div className="flex items-center gap-2 shrink-0">
            {toast.action ? (
              <button
                type="button"
                onClick={async () => {
                  const run = toast.action?.run;
                  setToast(null);
                  if (run) await run();
                }}
                className="font-bold text-[#5EEAD4] hover:underline"
              >
                {toast.action.label}
              </button>
            ) : null}
            {toast.undo ? (
              <button
                type="button"
                onClick={async () => {
                  const fn = toast.undo;
                  setToast(null);
                  if (fn) await fn();
                }}
                className="font-bold text-[#FDA4AF] hover:underline"
              >
                تراجع
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-[#8E8388] hover:text-white"
            >
              ✕
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
