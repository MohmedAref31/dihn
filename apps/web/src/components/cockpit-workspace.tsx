'use client';

import {
  AiKeyStatusDto,
  AiProviderName,
  AuthUserDto,
  BrainDumpResultDto,
  BrainDumpSource,
  CockpitBoardDto,
  CoachingTone,
  EnergyState,
  FocusProfileDto,
  FocusSessionMode,
  FocusSessionStatus,
  FocusStatsDto,
  GoalHorizon,
  GoalStatus,
  MorningEnergy,
  RecurrenceCadence,
  SensoryTheme,
  SoundscapeType,
  StaleSweepAction,
  TaskBucket,
  TaskDto,
  TaskEnergyCost,
  VisualTimerStyle,
} from '@adhd-sec-brain/shared';
import {
  Activity,
  Battery,
  BatteryCharging,
  Flame,
  Minimize2,
  Search,
  Settings,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ApiError,
  clearStoredAuthToken,
  dihnApi,
  getStoredAuthToken,
} from '../lib/api-client';
import {
  getGreeting,
  getTaskCompletedMessage,
} from '../lib/coaching-copy';
import { playWinCelebrationChime } from '../lib/focus-chime';
import { SoundscapeEngine } from '../lib/soundscape-engine';
import { applyThemeToDocument, getCachedTheme } from '../lib/theme-engine';
import { BrainDumpBar } from './brain-dump-bar';
import { CommandPalette } from './command-palette';
import { DailyFlowBanner } from './daily-flow-banner';
import { NightBriefModal } from './night-brief-modal';
import { NowFocusMonolith } from './now-focus-monolith';
import { OnboardingFlow } from './onboarding-flow';
import { PulseDrawer } from './pulse-drawer';
import { RailTab, SafetyRail } from './safety-rail';
import { SettingsDrawer } from './settings-drawer';

interface ToastState {
  message: string;
  undo?: () => Promise<void>;
  action?: {
    label: string;
    run: () => Promise<void>;
  };
}

const ENERGY_CYCLE: EnergyState[] = [
  EnergyState.HEAVY,
  EnergyState.STEADY,
  EnergyState.FLOW,
];

const ENERGY_LABELS: Record<EnergyState, string> = {
  [EnergyState.HEAVY]: 'بطارية منخفضة',
  [EnergyState.STEADY]: 'إيقاع هادئ',
  [EnergyState.FLOW]: 'طاقة انطلاق',
};

export function CockpitWorkspace() {
  const router = useRouter();
  const [board, setBoard] = useState<CockpitBoardDto | null>(null);
  const [focusStats, setFocusStats] = useState<FocusStatsDto | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUserDto | null>(null);
  const [aiKeys, setAiKeys] = useState<AiKeyStatusDto[]>([]);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pulseOpen, setPulseOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [nightBriefOpen, setNightBriefOpen] = useState(false);
  const [onboardingOverrideOpen, setOnboardingOverrideOpen] = useState(false);

  const [tunnelMode, setTunnelMode] = useState(false);
  const [soundscapePlaying, setSoundscapePlaying] = useState(false);
  const [soundVolume, setSoundVolume] = useState(0.28);
  const [celebratingWin, setCelebratingWin] = useState(false);
  const [dailyLaunchDismissed, setDailyLaunchDismissed] = useState(false);
  const [eveningDismissed, setEveningDismissed] = useState(false);
  const [localHour, setLocalHour] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittingDump, setSubmittingDump] = useState(false);
  const [lastTriage, setLastTriage] = useState<BrainDumpResultDto | null>(null);
  const [activeTab, setActiveTab] = useState<RailTab>('plan');
  const [highlightedNoteId, setHighlightedNoteId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [slowLoad, setSlowLoad] = useState(false);

  const lastSyncRef = useRef<number>(0);
  const soundscapeRef = useRef<SoundscapeEngine | null>(null);

  const getSoundEngine = useCallback(() => {
    if (!soundscapeRef.current) {
      soundscapeRef.current = new SoundscapeEngine();
    }
    return soundscapeRef.current;
  }, []);

  useEffect(() => {
    const cached = getCachedTheme();
    if (cached) applyThemeToDocument(cached);
    setLocalHour(new Date().getHours());
    const id = setInterval(() => {
      setLocalHour(new Date().getHours());
    }, 60_000);
    return () => {
      clearInterval(id);
      soundscapeRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    if (board?.focusProfile.sensoryTheme) {
      applyThemeToDocument(board.focusProfile.sensoryTheme);
    }
  }, [board?.focusProfile.sensoryTheme]);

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
    const handleKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        setPaletteOpen(true);
      } else if (e.key === 'Escape') {
        if (paletteOpen) setPaletteOpen(false);
        else if (tunnelMode) setTunnelMode(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [paletteOpen, tunnelMode]);

  useEffect(() => {
    if (tunnelMode && !board?.nowTask) {
      setTunnelMode(false);
    }
  }, [tunnelMode, board?.nowTask]);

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

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 5500);
    return () => clearTimeout(id);
  }, [toast]);

  const handleLogout = () => {
    soundscapeRef.current?.stop();
    setSoundscapePlaying(false);
    clearStoredAuthToken();
    router.replace('/login');
  };

  const handleToggleSoundscape = useCallback(() => {
    const preferred = board?.focusProfile.soundscape ?? SoundscapeType.BROWN;
    const engine = getSoundEngine();
    if (engine.isPlaying) {
      engine.stop();
      setSoundscapePlaying(false);
      return;
    }
    const target = preferred === SoundscapeType.OFF ? SoundscapeType.BROWN : preferred;
    engine.start(target);
    setSoundscapePlaying(engine.isPlaying);
  }, [board?.focusProfile.soundscape, getSoundEngine]);

  const handleUpdateProfile = async (patch: Partial<FocusProfileDto>) => {
    if (patch.sensoryTheme) {
      applyThemeToDocument(patch.sensoryTheme);
    }
    if (patch.soundscape !== undefined && soundscapePlaying) {
      const engine = getSoundEngine();
      if (patch.soundscape === SoundscapeType.OFF) {
        engine.stop();
        setSoundscapePlaying(false);
      } else {
        engine.start(patch.soundscape);
        setSoundscapePlaying(engine.isPlaying);
      }
    }
    try {
      await dihnApi.updateFocusProfile(patch);
      await refreshBoard();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر حفظ الإعداد حالياً.',
      );
    }
  };

  const handleSelectEnergy = async (energy: EnergyState) => {
    await dihnApi.setLiveEnergy(energy);
    await refreshBoard();
    showToast(`تم ضبط إيقاعك على: ${ENERGY_LABELS[energy]}`);
  };

  const handleCycleEnergy = async () => {
    const current = board?.focusProfile.currentEnergy ?? EnergyState.STEADY;
    const next = ENERGY_CYCLE[(ENERGY_CYCLE.indexOf(current) + 1) % ENERGY_CYCLE.length];
    await handleSelectEnergy(next);
  };

  const handleSubmitDump = async (rawText: string, source: BrainDumpSource) => {
    setSubmittingDump(true);
    try {
      const res = await dihnApi.submitBrainDump(rawText, source);
      setLastTriage(res);
      await refreshBoard();
      if (res.overflowedToLaterCount > 0) {
        showToast(
          `اليوم مكتمل (${board?.focusCapMax ?? 3}/${board?.focusCapMax ?? 3}) لحماية تركيزك — حُفظت ${res.overflowedToLaterCount} مهام في «لاحقاً».`,
        );
      } else {
        showToast('تم تفريغ الأفكار وترتيبها بهدوء.');
      }
    } finally {
      setSubmittingDump(false);
    }
  };

  const handleSubmitQuickTask = async (title: string) => {
    setSubmittingDump(true);
    try {
      await dihnApi.createQuickTask({ title });
      await refreshBoard();
      showToast('أُضيفت المهمة مباشرة بدون تعقيد.');
    } finally {
      setSubmittingDump(false);
    }
  };

  const handleSubmitQuickNote = async (text: string) => {
    setSubmittingDump(true);
    try {
      const isUrl = /^https?:\/\/\S+$/i.test(text);
      await dihnApi.parkCapture(
        isUrl ? { url: text } : { title: text },
      );
      await refreshBoard();
      setActiveTab('vault');
      showToast('حُفظت في خزنة الذاكرة بهدوء.');
    } finally {
      setSubmittingDump(false);
    }
  };

  const handleQuickMoveTask = async (task: TaskDto, nextBucket: TaskBucket) => {
    try {
      const cap = board?.focusCapMax ?? 3;
      const swapWithTaskId =
        nextBucket === TaskBucket.TODAY && board && board.focusCapCount >= cap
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

  const handlePickEasierTask = async () => {
    const picked = await dihnApi.pickEasierTask();
    await refreshBoard();
    if (picked) {
      showToast(`بدّلنا إلى خطوة أخف: «${picked.title}»`);
    } else {
      showToast('لا توجد مهمة أخرى أخف حالياً.');
    }
  };

  const handleDrifted = async (distractionText?: string) => {
    const res = await dihnApi.drifted(distractionText);
    await refreshBoard();
    if (res.parkedCapture) {
      setActiveTab('vault');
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
    const tone = board?.focusProfile.coachingTone ?? CoachingTone.WARM;

    await dihnApi.updateTask(taskId, { bucket: TaskBucket.DONE });
    if (soundscapePlaying) {
      getSoundEngine().stop();
      setSoundscapePlaying(false);
    }
    playWinCelebrationChime();
    setCelebratingWin(true);
    setTimeout(() => setCelebratingWin(false), 700);
    await refreshBoard();

    showToast(
      getTaskCompletedMessage(tone, finishedTitle),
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

  const handleUndoDoneTask = async (task: TaskDto) => {
    await dihnApi.updateTask(task.id, { bucket: TaskBucket.TODAY });
    await refreshBoard();
    showToast(`أعدنا «${task.title}» إلى قائمة اليوم.`);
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
    const capture = await dihnApi.parkCapture({
      title: task.title,
      goalId: task.goalId,
    });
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
    await parkTaskWithUndo(task, 'نُقلت إلى خزنة الذاكرة.');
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

  const handlePullCheckpointTask = async (taskId: string) => {
    await dihnApi.updateTask(taskId, { bucket: TaskBucket.NOW });
    await refreshBoard();
    showToast('تم وضع المهمة القريبة في بؤرة «الآن».');
  };

  const handlePullLaterToToday = async (task: TaskDto, swapTaskId?: string) => {
    await dihnApi.updateTask(task.id, {
      bucket: TaskBucket.TODAY,
      swapWithTaskId: swapTaskId,
    });
    await refreshBoard();
    showToast('تم نقل المهمة إلى اليوم.');
  };

  const handlePromoteCapture = async (captureId: string) => {
    await dihnApi.promoteCapture(captureId);
    await refreshBoard();
    showToast('تحولت الفكرة إلى مهمة مع بقاء المذكرة مرتبطة بها.');
  };

  const handleDeleteCapture = async (captureId: string) => {
    await dihnApi.deleteCapture(captureId);
    await refreshBoard();
    showToast('تمت إزالة المذكرة من خزنة الذاكرة.');
  };

  const handleParkNote = async (payload: {
    title: string;
    body?: string | null;
    url?: string | null;
    goalId?: string | null;
  }) => {
    await dihnApi.parkCapture(payload);
    await refreshBoard();
    showToast('حُفظت في خزنة الذاكرة بهدوء.');
  };

  const handleUpdateNote = async (
    noteId: string,
    payload: {
      title?: string;
      body?: string | null;
      url?: string | null;
      goalId?: string | null;
      isPinned?: boolean;
    },
  ) => {
    await dihnApi.updateMemoryNote(noteId, payload);
    await refreshBoard();
  };

  const handleSaveNightBrief = async (payload: {
    taskId?: string | null;
    firstMoveTitle?: string;
    morningEnergy: MorningEnergy;
  }) => {
    await dihnApi.upsertNightBrief(payload);
    await refreshBoard();
    showToast('حُفظت خطة غدٍ وستظهر عند الفجر.');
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
      showToast('الأهداف النشطة مكتملة — وُضع الهدف الجديد على الرف بهدوء.');
    } else {
      showToast('تمت إضافة الهدف.');
    }
  };

  const handleGoalNextStep = async (goalId: string) => {
    await dihnApi.generateGoalNextStep(goalId);
    await refreshBoard();
    showToast('أُضيفت الخطوة المقترحة في «لاحقاً».');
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
    payload: {
      title: string;
      entryStep: string;
      estimatedMinutes: number;
      energyCost?: TaskEnergyCost;
      goalId?: string | null;
      dueAt?: string | null;
    },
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

  const handleSweepAllStale = async (action: StaleSweepAction) => {
    const res = await dihnApi.sweepStaleTasks(action);
    await refreshBoard();
    showToast(`تم ترتيب ${res.affectedCount} مهام سابقة بنظافة.`);
  };

  const handleKeepYesterday = async (taskId: string) => {
    await dihnApi.updateTask(taskId, {});
    await refreshBoard();
    showToast('ثبّتنا المهمة لليوم بهدوء.');
  };

  const handleParkYesterday = async (task: TaskDto) => {
    await parkTaskWithUndo(task, 'نُقلت المهمة إلى «خزنة الذاكرة».');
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
    if (
      board?.focusProfile.autoPlayAudioOnFocus &&
      board.focusProfile.soundscape !== SoundscapeType.OFF
    ) {
      const engine = getSoundEngine();
      engine.start(board.focusProfile.soundscape);
      setSoundscapePlaying(engine.isPlaying);
    }
    await refreshBoard();
  };

  const handlePauseSession = async (sessionId: string) => {
    await dihnApi.pauseFocusSession(sessionId);
    if (soundscapePlaying) {
      getSoundEngine().stop();
      setSoundscapePlaying(false);
    }
    await refreshBoard();
  };

  const handleResumeSession = async (sessionId: string) => {
    await dihnApi.resumeFocusSession(sessionId);
    if (
      board?.focusProfile.autoPlayAudioOnFocus &&
      board.focusProfile.soundscape !== SoundscapeType.OFF
    ) {
      const engine = getSoundEngine();
      engine.start(board.focusProfile.soundscape);
      setSoundscapePlaying(engine.isPlaying);
    }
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
    if (soundscapePlaying) {
      getSoundEngine().stop();
      setSoundscapePlaying(false);
    }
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

  const handleOnboardingComplete = async (payload: {
    coachingTone: CoachingTone;
    sensoryTheme: SensoryTheme;
    timerStyle: VisualTimerStyle;
    soundscape: SoundscapeType;
    currentEnergy: EnergyState;
    firstDumpText?: string;
  }) => {
    applyThemeToDocument(payload.sensoryTheme);
    await dihnApi.updateFocusProfile({
      coachingTone: payload.coachingTone,
      sensoryTheme: payload.sensoryTheme,
      timerStyle: payload.timerStyle,
      soundscape: payload.soundscape,
      currentEnergy: payload.currentEnergy,
      onboardingCompleted: true,
    });
    if (payload.firstDumpText) {
      await dihnApi.submitBrainDump(payload.firstDumpText, BrainDumpSource.TEXT);
    }
    setOnboardingOverrideOpen(false);
    await refreshBoard();
    showToast('مساحتك جاهزة على مقاسك الآن!');
  };

  const handleOnboardingSkip = async () => {
    await dihnApi.updateFocusProfile({ onboardingCompleted: true });
    setOnboardingOverrideOpen(false);
    await refreshBoard();
  };

  const isFocusDimmed =
    focusStats?.activeSession?.status === FocusSessionStatus.ACTIVE;
  const hasAnyAiKey = aiKeys.some((k) => k.configured);
  const inTunnel = Boolean(tunnelMode && board?.nowTask);
  const nightBriefCandidates = board
    ? [board.nowTask, ...board.todayQueue, ...board.later].filter(
        (t): t is TaskDto => Boolean(t),
      )
    : [];

  const profile = board?.focusProfile;
  const currentEnergy = profile?.currentEnergy ?? EnergyState.STEADY;
  const showEveningWindDown = Boolean(
    board &&
      profile &&
      localHour !== null &&
      localHour >= profile.eveningWindDownHour &&
      !eveningDismissed,
  );
  const hasEasierCandidate = Boolean(
    board && (board.todayQueue.length > 0 || board.later.length > 0),
  );
  const showOnboarding = Boolean(
    board && (!board.focusProfile.onboardingCompleted || onboardingOverrideOpen),
  );

  const EnergyIcon =
    currentEnergy === EnergyState.HEAVY
      ? Battery
      : currentEnergy === EnergyState.FLOW
        ? Flame
        : BatteryCharging;

  return (
    <main className="min-h-screen px-3 py-4 sm:px-8 sm:py-8">
      <div className="max-w-5xl mx-auto space-y-4 sm:space-y-6">
        {/* Top Calm Identity + Live Energy + Search + Pulse + Settings */}
        {!inTunnel ? (
          <header className="space-y-3 sm:space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
              <div className="space-y-0.5">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-ruqaa text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
                    ذِهن
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">
                    {localHour !== null && profile
                      ? getGreeting(profile.coachingTone, currentUser?.name, localHour)
                      : 'مساعدك التنفيذي الخارجي'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => void handleCycleEnergy()}
                  title="تبديل حالة الطاقة الحالية"
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl surface-card text-[var(--text-primary)] font-medium smooth-t"
                >
                  <EnergyIcon
                    className="w-3.5 h-3.5"
                    style={{
                      color:
                        currentEnergy === EnergyState.HEAVY
                          ? 'var(--win-text)'
                          : currentEnergy === EnergyState.FLOW
                            ? 'var(--accent)'
                            : 'var(--text-secondary)',
                    }}
                  />
                  <span>{ENERGY_LABELS[currentEnergy]}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)] smooth-t"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>بحث</span>
                  <kbd className="hidden md:inline text-[10px] opacity-70 font-mono">
                    Ctrl+K
                  </kbd>
                </button>

                <button
                  type="button"
                  onClick={() => setPulseOpen(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)] smooth-t"
                >
                  <Activity className="w-3.5 h-3.5" style={{ color: 'var(--win-text)' }} />
                  <span>
                    {board?.doneToday.length ?? 0} إنجاز •{' '}
                    {focusStats?.todayMinutes ?? 0} د
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  aria-label="الإعدادات"
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)] smooth-t relative"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">التخصيص</span>
                  {aiKeys.length > 0 && !hasAnyAiKey ? (
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ background: 'var(--amber)' }}
                      title="يمكنك إضافة مفتاح AI مجاني من الإعدادات"
                    />
                  ) : null}
                </button>
              </div>
            </div>

            <BrainDumpBar
              isSubmitting={submittingDump}
              lastTriage={lastTriage}
              goals={
                board ? [...board.goals.spotlight, ...board.goals.paused] : []
              }
              onSubmitDump={handleSubmitDump}
              onSubmitQuickTask={handleSubmitQuickTask}
              onSubmitQuickNote={handleSubmitQuickNote}
              onDismissTriage={() => setLastTriage(null)}
              onQuickMoveTask={handleQuickMoveTask}
              onMoveToParking={handleMoveToParking}
              onLinkGoal={handleLinkGoal}
            />
          </header>
        ) : null}

        {errorMsg ? (
          <div
            className="rounded-2xl p-4 border text-xs flex items-center justify-between gap-3"
            style={{
              background: 'var(--accent-soft)',
              borderColor: 'var(--accent-border)',
            }}
          >
            <span style={{ color: 'var(--accent-text)' }}>{errorMsg}</span>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void refreshBoard();
              }}
              className="px-3 py-1.5 rounded-lg cta-primary font-semibold"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : null}

        {loading || !board || !profile ? (
          <div className="space-y-4">
            {slowLoad ? (
              <div className="rounded-2xl px-4 py-2.5 surface-card text-xs text-[var(--text-secondary)] text-center">
                جاري إيقاظ الخادم بهدوء... قد يستغرق الأمر بضع ثوانٍ عند أول فتح.
              </div>
            ) : null}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8">
              <div className="lg:col-span-7 surface-monolith rounded-2xl sm:rounded-3xl h-72 sm:h-80 animate-pulse" />
              <div className="lg:col-span-5 surface-rail rounded-2xl sm:rounded-3xl h-72 sm:h-80 animate-pulse" />
            </div>
          </div>
        ) : inTunnel ? (
          <div className="max-w-2xl mx-auto min-h-[82vh] flex flex-col justify-center space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setTunnelMode(false)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl surface-card text-xs text-[var(--text-secondary)] smooth-t"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>خروج من النفق (Esc)</span>
              </button>
            </div>
            <NowFocusMonolith
              nowTask={board.nowTask}
              goals={[...board.goals.spotlight, ...board.goals.paused]}
              upcomingCheckpoints={board.upcomingCheckpoints}
              latestWorkspaceSavePoint={board.latestWorkspaceSavePoint}
              activeSession={focusStats?.activeSession ?? null}
              focusProfile={profile}
              isCurrentlyPeakWindow={Boolean(focusStats?.isCurrentlyPeakWindow)}
              hasEasierCandidate={hasEasierCandidate}
              focusDimmed={Boolean(isFocusDimmed)}
              tunnelMode={true}
              soundscapePlaying={soundscapePlaying}
              celebratingWin={celebratingWin}
              onToggleTunnelMode={() => setTunnelMode(false)}
              onToggleSoundscape={handleToggleSoundscape}
              onPickEasierTask={handlePickEasierTask}
              onPullCheckpointTask={handlePullCheckpointTask}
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
          <div className="space-y-4 sm:space-y-5">
            <DailyFlowBanner
              coachingTone={profile.coachingTone}
              currentEnergy={profile.currentEnergy}
              needsDailyLaunch={board.needsDailyLaunch && !dailyLaunchDismissed}
              daysSinceLastActivity={board.daysSinceLastActivity}
              staleTasks={board.staleYesterday}
              activeNightBrief={board.activeNightBrief}
              pendingNightBrief={board.pendingNightBrief}
              nowTask={board.nowTask}
              showEveningWindDown={showEveningWindDown}
              doneTodayCount={board.doneToday.length}
              todayFocusMinutes={focusStats?.todayMinutes ?? 0}
              onSelectEnergy={handleSelectEnergy}
              onSweepAllStale={handleSweepAllStale}
              onKeepSingleStale={handleKeepYesterday}
              onParkSingleStale={handleParkYesterday}
              onLetGoSingleStale={handleLetGoYesterday}
              onDismissDailyLaunch={() => setDailyLaunchDismissed(true)}
              onDismissEvening={() => setEveningDismissed(true)}
              onOpenNightBrief={() => setNightBriefOpen(true)}
              onStartSpark={() =>
                handleStartSession(FocusSessionMode.SPARK, 120, false)
              }
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-7 items-start">
              <div className="lg:col-span-7">
                <NowFocusMonolith
                  nowTask={board.nowTask}
                  goals={[...board.goals.spotlight, ...board.goals.paused]}
                  upcomingCheckpoints={board.upcomingCheckpoints}
                  latestWorkspaceSavePoint={board.latestWorkspaceSavePoint}
                  activeSession={focusStats?.activeSession ?? null}
                  focusProfile={profile}
                  isCurrentlyPeakWindow={Boolean(focusStats?.isCurrentlyPeakWindow)}
                  hasEasierCandidate={hasEasierCandidate}
                  focusDimmed={Boolean(isFocusDimmed)}
                  tunnelMode={false}
                  soundscapePlaying={soundscapePlaying}
                  celebratingWin={celebratingWin}
                  onToggleTunnelMode={() => setTunnelMode(true)}
                  onToggleSoundscape={handleToggleSoundscape}
                  onPickEasierTask={handlePickEasierTask}
                  onPullCheckpointTask={handlePullCheckpointTask}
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

              <div className="lg:col-span-5">
                <SafetyRail
                  board={board}
                  dimmed={Boolean(isFocusDimmed)}
                  activeTab={activeTab}
                  highlightedNoteId={highlightedNoteId}
                  onTabChange={(tab) => {
                    setActiveTab(tab);
                    if (tab !== 'vault') setHighlightedNoteId(null);
                  }}
                  onPromoteTaskToNow={handlePromoteTaskToNow}
                  onPullLaterToToday={handlePullLaterToToday}
                  onUndoDoneTask={handleUndoDoneTask}
                  onParkNote={handleParkNote}
                  onUpdateNote={handleUpdateNote}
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
          </div>
        )}
      </div>

      {profile ? (
        <OnboardingFlow
          open={showOnboarding}
          initialTone={profile.coachingTone}
          initialTheme={profile.sensoryTheme}
          initialTimerStyle={profile.timerStyle}
          initialSoundscape={profile.soundscape}
          initialEnergy={profile.currentEnergy}
          onComplete={handleOnboardingComplete}
          onSkip={handleOnboardingSkip}
        />
      ) : null}

      {profile ? (
        <SettingsDrawer
          open={settingsOpen}
          profile={profile}
          keys={aiKeys}
          soundVolume={soundVolume}
          onSoundVolumeChange={(v) => {
            setSoundVolume(v);
            getSoundEngine().setVolume(v);
          }}
          onClose={() => setSettingsOpen(false)}
          onUpdateProfile={handleUpdateProfile}
          onRerunOnboarding={() => setOnboardingOverrideOpen(true)}
          onSaveKey={handleSaveAiKey}
          onDeleteKey={handleDeleteAiKey}
          onLogout={handleLogout}
        />
      ) : null}

      <PulseDrawer
        open={pulseOpen}
        stats={focusStats}
        doneToday={board?.doneToday ?? []}
        hasPendingNightBrief={Boolean(board?.pendingNightBrief)}
        onClose={() => setPulseOpen(false)}
        onUndoDoneTask={handleUndoDoneTask}
        onOpenNightBrief={() => setNightBriefOpen(true)}
      />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onSelectTask={handlePromoteTaskToNow}
        onSelectNote={(noteId) => {
          setActiveTab('vault');
          setHighlightedNoteId(noteId);
        }}
        onSelectGoal={() => setActiveTab('plan')}
        onSetEnergy={handleSelectEnergy}
        onToggleTunnel={() => {
          if (board?.nowTask) setTunnelMode((v) => !v);
        }}
        onToggleSoundscape={handleToggleSoundscape}
        onPickEasierTask={handlePickEasierTask}
        onOpenNightBrief={() => setNightBriefOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <NightBriefModal
        open={nightBriefOpen}
        candidateTasks={nightBriefCandidates}
        pendingBrief={board?.pendingNightBrief ?? null}
        onClose={() => setNightBriefOpen(false)}
        onSave={handleSaveNightBrief}
        onClear={handleClearNightBrief}
      />

      {toast ? (
        <div className="fixed bottom-4 inset-x-3 sm:inset-x-auto sm:bottom-6 sm:start-6 z-50 toast-in surface-panel rounded-2xl px-4 py-3 shadow-2xl flex items-center justify-between gap-3 text-xs max-w-md">
          <span className="text-[var(--text-primary)]">{toast.message}</span>
          <div className="flex items-center gap-2 shrink-0">
            {toast.action ? (
              <button
                type="button"
                onClick={async () => {
                  const run = toast.action?.run;
                  setToast(null);
                  if (run) await run();
                }}
                className="font-bold hover:underline"
                style={{ color: 'var(--win-text)' }}
              >
                {toast.action.label}
              </button>
            ) : null}
            {toast.undo ? (
              <button
                type="button"
                onClick={async () => {
                  const undoFn = toast.undo;
                  setToast(null);
                  if (undoFn) await undoFn();
                }}
                className="font-bold hover:underline"
                style={{ color: 'var(--accent-text)' }}
              >
                تراجع
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              إغلاق
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
