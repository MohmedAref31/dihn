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
  MemoryNoteDto,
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
  AlertCircle,
  Battery,
  BatteryCharging,
  Check,
  ChevronDown,
  Flame,
  Minimize2,
  Search,
  Settings,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useOptimisticWorkspace } from '../hooks/use-optimistic-workspace';
import {
  API_BASE,
  ApiError,
  clearStoredAuthToken,
  dihnApi,
  getBrowserTimeZone,
  getStoredAuthToken,
} from '../lib/api-client';
import {
  getGreeting,
  getTaskCompletedMessage,
} from '../lib/coaching-copy';
import { playWinCelebrationChime } from '../lib/focus-chime';
import {
  FocusNotificationController,
  createBrowserFocusNotificationController,
} from '../lib/focus-notification-controller';
import {
  OptimisticToastItem,
  createTempId,
} from '../lib/optimistic-workspace-engine';
import { SoundscapeEngine } from '../lib/soundscape-engine';
import { syncSwAuthConfig } from '../lib/sw-auth-bridge';
import { applyThemeToDocument, getCachedTheme } from '../lib/theme-engine';
import {
  applyClearNightBrief,
  applyCreateGoal,
  applyCreateRecurringStep,
  applyCreateTask,
  applyDeleteGoal,
  applyDeleteNote,
  applyDeleteRecurringStep,
  applyDeleteTask,
  applyEnergySelection,
  applyExtendSession,
  applyFinishSessionOptimistic,
  applyKeepYesterdayTask,
  applyMoveTaskBucket,
  applyParkNote,
  applyPauseSession,
  applyProfilePatch,
  applyResumeSession,
  applySavePoint,
  applySetActiveSession,
  applySweepStaleTasks,
  applyTaskFieldsUpdate,
  applyToggleMicroStep,
  applyUpdateGoal,
  applyUpdateNote,
  applyUpdateRecurringStep,
  applyUpsertNightBrief,
  makeOptimisticFocusSession,
  makeOptimisticGoal,
  makeOptimisticNightBrief,
  makeOptimisticNote,
  makeOptimisticTask,
  reconcileEnergyProfile,
  reconcileFinishedSession,
  reconcileGoal,
  reconcileMicroStep,
  reconcileNote,
  reconcileProfile,
  reconcilePromotedCapture,
  reconcileRecurringStep,
  reconcileTask,
} from '../lib/workspace-reducers';
import { BrainDumpBar } from './brain-dump-bar';
import { CommandPalette } from './command-palette';
import { DailyFlowBanner } from './daily-flow-banner';
import { DihnLogo } from './dihn-logo';
import { NightBriefModal } from './night-brief-modal';
import { NowFocusMonolith } from './now-focus-monolith';
import { OnboardingFlow } from './onboarding-flow';
import { PulseDrawer } from './pulse-drawer';
import { RailTab, SafetyRail } from './safety-rail';
import { SettingsDrawer } from './settings-drawer';

const ENERGY_LABELS: Record<EnergyState, string> = {
  [EnergyState.HEAVY]: 'بطارية منخفضة',
  [EnergyState.STEADY]: 'إيقاع هادئ',
  [EnergyState.FLOW]: 'طاقة انطلاق',
};

const ENERGY_OPTIONS: Array<{
  value: EnergyState;
  label: string;
  hint: string;
}> = [
  {
    value: EnergyState.HEAVY,
    label: 'بطارية منخفضة',
    hint: 'شرارة دقيقتين ومهام أخف',
  },
  {
    value: EnergyState.STEADY,
    label: 'إيقاع هادئ',
    hint: 'إيقاع متوازن خطوة بخطوة',
  },
  {
    value: EnergyState.FLOW,
    label: 'طاقة انطلاق',
    hint: 'جلسات أعمق (٢٥ إلى ٤٥ د)',
  },
];

export function CockpitWorkspace() {
  const router = useRouter();
  const refreshBoardRef = useRef<
    (opts?: { force?: boolean; quiet?: boolean }) => Promise<void>
  >(async () => undefined);

  const { engine, state: workspaceState } = useOptimisticWorkspace({
    onNotFoundRefresh: () => refreshBoardRef.current({ force: true, quiet: true }),
  });

  const board = workspaceState.board;
  const focusStats = workspaceState.focusStats;
  const toasts = workspaceState.toasts;

  const [currentUser, setCurrentUser] = useState<AuthUserDto | null>(null);
  const [aiKeys, setAiKeys] = useState<AiKeyStatusDto[]>([]);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pulseOpen, setPulseOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [nightBriefOpen, setNightBriefOpen] = useState(false);
  const [onboardingOverrideOpen, setOnboardingOverrideOpen] = useState(false);
  const [energyMenuOpen, setEnergyMenuOpen] = useState(false);
  const energyMenuRef = useRef<HTMLDivElement>(null);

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
  const [slowLoad, setSlowLoad] = useState(false);

  const lastSyncRef = useRef<number>(0);
  const soundscapeRef = useRef<SoundscapeEngine | null>(null);
  const resumeSoundscapeAfterPauseRef = useRef<boolean>(false);
  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  const notificationControllerRef = useRef<FocusNotificationController | null>(null);
  const sessionActionsRef = useRef<{
    pause: (id: string) => Promise<void>;
    resume: (id: string) => Promise<void>;
    finish: (id: string) => Promise<void>;
  }>({
    pause: async () => undefined,
    resume: async () => undefined,
    finish: async () => undefined,
  });

  const getNotificationController = useCallback(() => {
    if (!notificationControllerRef.current) {
      notificationControllerRef.current = createBrowserFocusNotificationController();
    }
    return notificationControllerRef.current;
  }, []);

  const getSoundEngine = useCallback(() => {
    if (!soundscapeRef.current) {
      soundscapeRef.current = new SoundscapeEngine();
    }
    return soundscapeRef.current;
  }, []);

  const restartSoundscape = useCallback(
    (type?: SoundscapeType) => {
      const target = type ?? board?.focusProfile.soundscape ?? SoundscapeType.OFF;
      if (target === SoundscapeType.OFF) return;
      const engineAudio = getSoundEngine();
      engineAudio.start(target);
      setSoundscapePlaying(engineAudio.isPlaying);
    },
    [board?.focusProfile.soundscape, getSoundEngine],
  );

  useEffect(() => {
    const cached = getCachedTheme();
    if (cached) applyThemeToDocument(cached);
    const token = getStoredAuthToken();
    if (token) {
      void syncSwAuthConfig({
        token,
        apiBase: API_BASE,
        timezone: getBrowserTimeZone(),
      });
    }
    setLocalHour(new Date().getHours());
    const id = setInterval(() => {
      setLocalHour(new Date().getHours());
    }, 60_000);
    const timers = toastTimersRef.current;
    return () => {
      clearInterval(id);
      soundscapeRef.current?.dispose();
      void notificationControllerRef.current?.clear();
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  useEffect(() => {
    if (board?.focusProfile.sensoryTheme) {
      applyThemeToDocument(board.focusProfile.sensoryTheme);
    }
  }, [board?.focusProfile.sensoryTheme]);

  const refreshBoard = useCallback(
    async (opts?: { force?: boolean; quiet?: boolean }) => {
      if (!getStoredAuthToken()) {
        router.replace('/login');
        return;
      }

      const epoch = engine.beginSync();
      try {
        if (opts?.quiet) {
          const [nextBoard, nextStats] = await Promise.all([
            dihnApi.getBoard(),
            dihnApi.getFocusStats(),
          ]);
          engine.commitSync(
            { board: nextBoard, focusStats: nextStats },
            epoch,
            Boolean(opts?.force),
          );
        } else {
          const [nextBoard, nextStats, nextUser, nextKeys] = await Promise.all([
            dihnApi.getBoard(),
            dihnApi.getFocusStats(),
            dihnApi.getMe(),
            dihnApi.getAiKeys(),
          ]);
          engine.commitSync(
            { board: nextBoard, focusStats: nextStats },
            epoch,
            Boolean(opts?.force),
          );
          setCurrentUser(nextUser);
          setAiKeys(nextKeys);
          setErrorMsg(null);
        }
        lastSyncRef.current = Date.now();
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          soundscapeRef.current?.stop();
          setSoundscapePlaying(false);
          void notificationControllerRef.current?.clear();
          clearStoredAuthToken();
          engine.clear();
          router.replace('/login');
          return;
        }
        if (!opts?.quiet) {
          setErrorMsg(
            err instanceof Error ? err.message : 'تعذر الاتصال بالخادم حالياً.',
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [engine, router],
  );

  refreshBoardRef.current = refreshBoard;

  const scheduleQuietRefresh = useCallback(() => {
    void refreshBoardRef.current({ quiet: true });
  }, []);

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
        void refreshBoard({ quiet: true });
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
      const activeTag = document.activeElement?.tagName;
      const inField =
        activeTag === 'INPUT' ||
        activeTag === 'TEXTAREA' ||
        activeTag === 'SELECT' ||
        (document.activeElement instanceof HTMLElement &&
          document.activeElement.isContentEditable);
    const anyOverlayOpen =
        paletteOpen || settingsOpen || pulseOpen || nightBriefOpen || energyMenuOpen;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === '/' && !inField && !anyOverlayOpen) {
        e.preventDefault();
        setPaletteOpen(true);
      } else if (
        e.code === 'KeyD' &&
        !inField &&
        !anyOverlayOpen &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        const dumpInput = document.getElementById('brain-dump-input');
        if (dumpInput) {
          e.preventDefault();
          dumpInput.focus();
        }
      } else if (
        e.code === 'KeyT' &&
        !inField &&
        !anyOverlayOpen &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        board
      ) {
        e.preventDefault();
        setTunnelMode((v) => !v);
      } else if (e.key === 'Escape') {
        if (e.defaultPrevented) return;
        if (energyMenuOpen) setEnergyMenuOpen(false);
        else if (paletteOpen) setPaletteOpen(false);
        else if (settingsOpen) setSettingsOpen(false);
        else if (pulseOpen) setPulseOpen(false);
        else if (nightBriefOpen) setNightBriefOpen(false);
        else if (tunnelMode) setTunnelMode(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [paletteOpen, settingsOpen, pulseOpen, nightBriefOpen, energyMenuOpen, tunnelMode, board]);

  useEffect(() => {
    if (!energyMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        energyMenuRef.current &&
        !energyMenuRef.current.contains(e.target as Node)
      ) {
        setEnergyMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [energyMenuOpen]);

  const showToast = useCallback(
    (
      message: string,
      undo?: () => Promise<void>,
      action?: OptimisticToastItem['action'],
      variant: OptimisticToastItem['variant'] = 'info',
      retry?: () => Promise<void>,
    ) => {
      engine.pushToast({ message, variant, undo, action, retry });
    },
    [engine],
  );

  useEffect(() => {
    const activeIds = new Set(toasts.map((t) => t.id));
    for (const [id, timer] of toastTimersRef.current.entries()) {
      if (!activeIds.has(id)) {
        clearTimeout(timer);
        toastTimersRef.current.delete(id);
      }
    }
    for (const t of toasts) {
      if (!toastTimersRef.current.has(t.id)) {
        const delay = t.variant === 'error' ? 9000 : 5500;
        const timer = setTimeout(() => {
          toastTimersRef.current.delete(t.id);
          engine.dismissToast(t.id);
        }, delay);
        toastTimersRef.current.set(t.id, timer);
      }
    }
  }, [toasts, engine]);

  const handleLogout = () => {
    soundscapeRef.current?.stop();
    setSoundscapePlaying(false);
    void notificationControllerRef.current?.clear();
    clearStoredAuthToken();
    engine.clear();
    router.replace('/login');
  };

  const handleToggleSoundscape = useCallback(() => {
    const preferred = board?.focusProfile.soundscape ?? SoundscapeType.BROWN;
    const engineAudio = getSoundEngine();
    if (engineAudio.isPlaying) {
      engineAudio.stop();
      setSoundscapePlaying(false);
      return;
    }
    const target = preferred === SoundscapeType.OFF ? SoundscapeType.BROWN : preferred;
    engineAudio.start(target);
    setSoundscapePlaying(engineAudio.isPlaying);
  }, [board?.focusProfile.soundscape, getSoundEngine]);

  const handleUpdateProfile = async (patch: Partial<FocusProfileDto>) => {
    const prevTheme = board?.focusProfile.sensoryTheme;
    const prevSoundscape = board?.focusProfile.soundscape;
    const wasPlaying = soundscapePlaying;

    if (patch.sensoryTheme) {
      applyThemeToDocument(patch.sensoryTheme);
    }
    if (patch.soundscape !== undefined && soundscapePlaying) {
      const engineAudio = getSoundEngine();
      if (patch.soundscape === SoundscapeType.OFF) {
        engineAudio.stop();
        setSoundscapePlaying(false);
      } else {
        engineAudio.start(patch.soundscape);
        setSoundscapePlaying(engineAudio.isPlaying);
      }
    }

    await engine.runOptimistic({
      apply: (snap) => applyProfilePatch(snap, patch),
      request: () => dihnApi.updateFocusProfile(patch),
      reconcile: (snap, profile) => reconcileProfile(snap, profile),
      onRollback: () => {
        if (prevTheme) applyThemeToDocument(prevTheme);
        if (patch.soundscape !== undefined && wasPlaying) {
          restartSoundscape(prevSoundscape);
        }
      },
      errorMessage: 'تعذر حفظ الإعداد حالياً.',
    });
  };

  const handleSelectSoundscape = useCallback(
    (type: SoundscapeType) => {
      const prevSoundscape = board?.focusProfile.soundscape;
      const wasPlaying = soundscapePlaying;
      const engineAudio = getSoundEngine();

      if (type === SoundscapeType.OFF) {
        engineAudio.stop();
        setSoundscapePlaying(false);
      } else {
        engineAudio.start(type);
        setSoundscapePlaying(engineAudio.isPlaying);
      }

      void engine.runOptimistic({
        apply: (snap) => applyProfilePatch(snap, { soundscape: type }),
        request: () => dihnApi.updateFocusProfile({ soundscape: type }),
        reconcile: (snap, profile) => reconcileProfile(snap, profile),
        onRollback: () => {
          if (wasPlaying && prevSoundscape && prevSoundscape !== SoundscapeType.OFF) {
            restartSoundscape(prevSoundscape);
          } else {
            getSoundEngine().stop();
            setSoundscapePlaying(false);
          }
        },
        errorMessage: 'تعذر تحديث صوت الخلفية.',
      });
    },
    [board?.focusProfile.soundscape, engine, getSoundEngine, restartSoundscape, soundscapePlaying],
  );

  const handleSoundVolumeChange = useCallback(
    (volume: number) => {
      setSoundVolume(volume);
      getSoundEngine().setVolume(volume);
    },
    [getSoundEngine],
  );

  const handleSelectEnergy = async (energy: EnergyState) => {
    setEnergyMenuOpen(false);
    const res = await engine.runOptimistic({
      apply: (snap) => applyEnergySelection(snap, energy),
      request: () => dihnApi.setLiveEnergy(energy),
      reconcile: (snap, profile) => reconcileEnergyProfile(snap, profile),
      errorMessage: 'تعذر تحديث حالة الطاقة.',
    });
    if (res.ok) {
      showToast(`تم ضبط إيقاعك على: ${ENERGY_LABELS[energy]}`);
    }
  };

  // AI-generated action: calm pending indicator, no fabricated optimistic output
  const handleSubmitDump = async (rawText: string, source: BrainDumpSource) => {
    setSubmittingDump(true);
    try {
      const res = await dihnApi.submitBrainDump(rawText, source);
      setLastTriage(res);
      await refreshBoard({ force: true, quiet: true });
      if (res.overflowedToLaterCount > 0) {
        showToast(
          `اكتمل حد اليوم (${board?.focusCapMax ?? 3}/${board?.focusCapMax ?? 3}). حُفظت ${res.overflowedToLaterCount} مهام في «لاحقاً».`,
        );
      } else {
        showToast('تم تفريغ الأفكار وترتيبها.');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر تفريغ الأفكار حالياً.',
        undefined,
        undefined,
        'error',
        () => handleSubmitDump(rawText, source),
      );
    } finally {
      setSubmittingDump(false);
    }
  };

  const handleSubmitQuickTask = async (title: string) => {
    const tempId = createTempId('task');
    const res = await engine.runOptimistic({
      apply: (snap) =>
        applyCreateTask(snap, makeOptimisticTask(snap, tempId, { title })),
      request: () => dihnApi.createQuickTask({ title }),
      reconcile: (snap, serverTask) => reconcileTask(snap, serverTask, tempId),
      errorMessage: 'تعذر إضافة المهمة.',
    });
    if (res.ok) {
      showToast('أُضيفت المهمة.');
    }
  };

  const handleSubmitQuickNote = async (text: string) => {
    const isUrl = /^https?:\/\/\S+$/i.test(text);
    const payload = isUrl ? { url: text } : { title: text };
    const tempId = createTempId('note');
    setActiveTab('vault');
    const res = await engine.runOptimistic({
      apply: (snap) =>
        applyParkNote(snap, makeOptimisticNote(snap, tempId, payload)),
      request: () => dihnApi.parkCapture(payload),
      reconcile: (snap, serverNote) => reconcileNote(snap, serverNote, tempId),
      errorMessage: 'تعذر حفظ المذكرة.',
    });
    if (res.ok) {
      showToast('حُفظت في خزنة الذاكرة.');
    }
  };

  const handleQuickMoveTask = async (task: TaskDto, nextBucket: TaskBucket) => {
    const cap = board?.focusCapMax ?? 3;
    const swapWithTaskId =
      nextBucket === TaskBucket.TODAY && board && board.focusCapCount >= cap
        ? board.todayQueue[board.todayQueue.length - 1]?.id ?? board.nowTask?.id
        : undefined;
    const res = await engine.runOptimistic({
      apply: (snap) =>
        applyMoveTaskBucket(snap, task.id, nextBucket, swapWithTaskId),
      request: () =>
        dihnApi.updateTask(task.id, { bucket: nextBucket, swapWithTaskId }),
      reconcile: (snap, serverTask) => reconcileTask(snap, serverTask),
      errorMessage: 'تعذر نقل المهمة.',
      backgroundRefresh: scheduleQuietRefresh,
    });
    if (res.ok) {
      showToast('تم تعديل تصنيف المهمة.');
    }
  };

  // AI-generated action: pending feedback, no fabricated entry step
  const handleStuck = async (taskId: string) => {
    const previousEntry = board?.nowTask?.entryStep;
    try {
      const updated = await dihnApi.shrinkEntryStep(taskId);
      engine.applyConfirmedUpdate((current) => reconcileTask(current, updated));
      showToast(
        'تم تصغير خطوة البداية لخطوة أخف.',
        previousEntry
          ? async () => {
              await engine.runOptimistic({
                apply: (snap) =>
                  applyTaskFieldsUpdate(snap, taskId, { entryStep: previousEntry }),
                request: () =>
                  dihnApi.updateTask(taskId, { entryStep: previousEntry }),
                reconcile: (snap, t) => reconcileTask(snap, t),
                errorMessage: 'تعذر التراجع عن خطوة البداية.',
              });
            }
          : undefined,
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر تصغير خطوة البداية حالياً.',
        undefined,
        undefined,
        'error',
        () => handleStuck(taskId),
      );
    }
  };

  const handlePickEasierTask = async () => {
    try {
      const picked = await dihnApi.pickEasierTask();
      await refreshBoard({ force: true, quiet: true });
      if (picked) {
        showToast(`بدّلنا إلى خطوة أخف: «${picked.title}»`);
      } else {
        showToast('لا توجد مهمة أخرى أخف حالياً.');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر اختيار مهمة أخف حالياً.',
        undefined,
        undefined,
        'error',
        () => handlePickEasierTask(),
      );
    }
  };

  const handleDrifted = async (distractionText?: string) => {
    try {
      const res = await dihnApi.drifted(distractionText);
      if (res.parkedCapture) {
        const parked = res.parkedCapture;
        engine.applyConfirmedUpdate((current) => applyParkNote(current, parked));
        setActiveTab('vault');
        const captureId = res.parkedCapture.id;
        showToast(res.refocusMessage, async () => {
          await engine.runOptimistic({
            apply: (snap) => applyDeleteNote(snap, captureId),
            request: () => dihnApi.deleteCapture(captureId),
            errorMessage: 'تعذر التراجع عن المذكرة.',
          });
        });
      } else {
        showToast(res.refocusMessage);
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر حفظ التشتت حالياً.',
        undefined,
        undefined,
        'error',
        () => handleDrifted(distractionText),
      );
    }
  };

  // AI-generated action: pending feedback, no fabricated wrap-up steps
  const handleOpenClose10 = async (taskId: string) => {
    try {
      const updated = await dihnApi.openClose10(taskId);
      engine.applyConfirmedUpdate((current) => reconcileTask(current, updated));
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر تجهيز خطوات الإقفال حالياً.',
        undefined,
        undefined,
        'error',
        () => handleOpenClose10(taskId),
      );
    }
  };

  const handleToggleMicroStep = async (
    taskId: string,
    stepId: string,
    isDone: boolean,
  ) => {
    await engine.runOptimistic({
      apply: (snap) => applyToggleMicroStep(snap, taskId, stepId, isDone),
      request: () => dihnApi.toggleMicroStep(taskId, stepId, isDone),
      reconcile: (snap, step) => reconcileMicroStep(snap, step),
      errorMessage: 'تعذر تحديث خطوة الإقفال.',
    });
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

    if (soundscapePlaying) {
      getSoundEngine().stop();
      setSoundscapePlaying(false);
    }
    playWinCelebrationChime();
    setCelebratingWin(true);
    setTimeout(() => setCelebratingWin(false), 700);

    const res = await engine.runOptimistic({
      apply: (snap) => applyMoveTaskBucket(snap, taskId, TaskBucket.DONE),
      request: () => dihnApi.updateTask(taskId, { bucket: TaskBucket.DONE }),
      reconcile: (snap, serverTask) => reconcileTask(snap, serverTask),
      errorMessage: 'تعذر إتمام المهمة، تمت إعادتها إلى موضعها.',
      backgroundRefresh: scheduleQuietRefresh,
    });

    if (res.ok) {
      showToast(
        getTaskCompletedMessage(tone, finishedTitle),
        async () => {
          await engine.runOptimistic({
            apply: (snap) => applyMoveTaskBucket(snap, taskId, TaskBucket.NOW),
            request: () => dihnApi.updateTask(taskId, { bucket: TaskBucket.NOW }),
            reconcile: (snap, t) => reconcileTask(snap, t),
            errorMessage: 'تعذر التراجع عن الإتمام.',
            backgroundRefresh: scheduleQuietRefresh,
          });
        },
        isLongGoal && linkedGoalId
          ? {
              label: '✦ اقترح الخطوة التالية',
              run: () => handleGoalNextStep(linkedGoalId),
            }
          : undefined,
      );
    }
  };

  const handleUndoDoneTask = async (task: TaskDto) => {
    const res = await engine.runOptimistic({
      apply: (snap) => applyMoveTaskBucket(snap, task.id, TaskBucket.TODAY),
      request: () => dihnApi.updateTask(task.id, { bucket: TaskBucket.TODAY }),
      reconcile: (snap, serverTask) => reconcileTask(snap, serverTask),
      errorMessage: 'تعذر إعادة المهمة إلى قائمة اليوم.',
      backgroundRefresh: scheduleQuietRefresh,
    });
    if (res.ok) {
      showToast(`أعدنا «${task.title}» إلى قائمة اليوم.`);
    }
  };

  const handleSavePoint = async (
    task: TaskDto,
    recapText: string,
    nextTwoMinStep: string,
  ) => {
    const tempSavePoint = {
      id: createTempId('sp'),
      taskId: task.id,
      taskTitle: task.title,
      recapText,
      nextTwoMinStep,
      createdAt: new Date().toISOString(),
    };
    const res = await engine.runOptimistic({
      apply: (snap) => applySavePoint(snap, tempSavePoint),
      request: () =>
        dihnApi.createSavePoint({
          taskId: task.id,
          recapText,
          nextTwoMinStep,
        }),
      reconcile: (snap, saved) => applySavePoint(snap, saved),
      errorMessage: 'تعذر حفظ نقطة العودة.',
    });
    if (res.ok) {
      showToast('حُفظت نقطة العودة.');
    }
  };

  const parkTaskWithUndo = async (task: TaskDto, message: string): Promise<boolean> => {
    const tempNoteId = createTempId('note');
    let createdCapture: MemoryNoteDto | null = null;
    const res = await engine.runOptimistic({
      apply: (snap) => {
        const withNote = applyParkNote(
          snap,
          makeOptimisticNote(snap, tempNoteId, {
            title: task.title,
            goalId: task.goalId,
          }),
        );
        return applyMoveTaskBucket(withNote, task.id, TaskBucket.LET_GO);
      },
      request: async () => {
        const capture =
          createdCapture ??
          (await dihnApi.parkCapture({
            title: task.title,
            goalId: task.goalId,
          }));
        createdCapture = capture;
        const updatedTask = await dihnApi.updateTask(task.id, {
          bucket: TaskBucket.LET_GO,
        });
        return { capture, updatedTask };
      },
      reconcile: (snap, { capture }) => {
        const withNote = reconcileNote(snap, capture, tempNoteId);
        return applyMoveTaskBucket(withNote, task.id, TaskBucket.LET_GO);
      },
      errorMessage: 'تعذر نقل المهمة إلى خزنة الذاكرة.',
      backgroundRefresh: scheduleQuietRefresh,
    });

    if (res.ok) {
      const captureId = res.value.capture.id;
      showToast(message, async () => {
        try {
          await dihnApi.deleteCapture(captureId);
          try {
            await dihnApi.updateTask(task.id, { bucket: task.bucket });
          } catch {
            await dihnApi.updateTask(task.id, { bucket: TaskBucket.LATER });
          }
          await refreshBoard({ force: true, quiet: true });
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : 'تعذر التراجع عن النقل.',
            undefined,
            undefined,
            'error',
          );
        }
      });
    }
    return res.ok;
  };

  const handleMoveToParking = async (task: TaskDto) => {
    const prevTriage = lastTriage;
    setLastTriage((prev) =>
      prev
        ? {
            ...prev,
            createdTasks: prev.createdTasks.filter((t) => t.id !== task.id),
          }
        : null,
    );
    const ok = await parkTaskWithUndo(task, 'نُقلت إلى خزنة الذاكرة.');
    if (!ok) {
      setLastTriage(prevTriage);
    }
  };

  const handleLinkGoal = async (taskId: string, goalId: string | null) => {
    const prevTriage = lastTriage;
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
    const res = await engine.runOptimistic({
      apply: (snap) => applyTaskFieldsUpdate(snap, taskId, { goalId }),
      request: () => dihnApi.updateTask(taskId, { goalId }),
      reconcile: (snap, serverTask) => reconcileTask(snap, serverTask),
      onRollback: () => setLastTriage(prevTriage),
      errorMessage: 'تعذر ربط المهمة بالهدف.',
    });
    if (res.ok) {
      showToast(goalId ? 'تم ربط المهمة بالهدف.' : 'تم فك ربط الهدف.');
    }
  };

  const handlePromoteTaskToNow = async (task: TaskDto) => {
    await engine.runOptimistic({
      apply: (snap) => applyMoveTaskBucket(snap, task.id, TaskBucket.NOW),
      request: () => dihnApi.updateTask(task.id, { bucket: TaskBucket.NOW }),
      reconcile: (snap, serverTask) => reconcileTask(snap, serverTask),
      errorMessage: 'تعذر نقل المهمة إلى بؤرة «الآن».',
      backgroundRefresh: scheduleQuietRefresh,
    });
  };

  const handlePullCheckpointTask = async (taskId: string) => {
    const res = await engine.runOptimistic({
      apply: (snap) => applyMoveTaskBucket(snap, taskId, TaskBucket.NOW),
      request: () => dihnApi.updateTask(taskId, { bucket: TaskBucket.NOW }),
      reconcile: (snap, serverTask) => reconcileTask(snap, serverTask),
      errorMessage: 'تعذر وضع المهمة في بؤرة «الآن».',
      backgroundRefresh: scheduleQuietRefresh,
    });
    if (res.ok) {
      showToast('تم وضع المهمة القريبة في بؤرة «الآن».');
    }
  };

  const handlePullLaterToToday = async (task: TaskDto, swapTaskId?: string) => {
    const res = await engine.runOptimistic({
      apply: (snap) =>
        applyMoveTaskBucket(snap, task.id, TaskBucket.TODAY, swapTaskId),
      request: () =>
        dihnApi.updateTask(task.id, {
          bucket: TaskBucket.TODAY,
          swapWithTaskId: swapTaskId,
        }),
      reconcile: (snap, serverTask) => reconcileTask(snap, serverTask),
      errorMessage: 'تعذر نقل المهمة إلى اليوم.',
      backgroundRefresh: scheduleQuietRefresh,
    });
    if (res.ok) {
      showToast('تم نقل المهمة إلى اليوم.');
    }
  };

  const handlePromoteCapture = async (captureId: string) => {
    const res = await engine.runOptimistic({
      apply: (snap) => snap,
      request: () => dihnApi.promoteCapture(captureId),
      reconcile: (snap, createdTask) =>
        reconcilePromotedCapture(snap, captureId, createdTask),
      errorMessage: 'تعذر تحويل المذكرة إلى مهمة.',
      backgroundRefresh: scheduleQuietRefresh,
    });
    if (res.ok) {
      showToast('تحولت الفكرة إلى مهمة مع بقاء المذكرة مرتبطة بها.');
    }
  };

  const handleDeleteCapture = async (captureId: string) => {
    const deletedNote = board?.memoryNotes.find((n) => n.id === captureId);
    const res = await engine.runOptimistic({
      apply: (snap) => applyDeleteNote(snap, captureId),
      request: () => dihnApi.deleteCapture(captureId),
      errorMessage: 'تعذر إزالة المذكرة من خزنة الذاكرة.',
    });
    if (res.ok) {
      showToast(
        'تمت إزالة المذكرة من خزنة الذاكرة.',
        deletedNote
          ? async () => {
              try {
                await dihnApi.parkCapture({
                  title: deletedNote.title,
                  body: deletedNote.body,
                  url: deletedNote.url,
                  kind: deletedNote.kind,
                  tags: deletedNote.tags,
                  goalId: deletedNote.goalId,
                  linkedTaskId: deletedNote.linkedTaskId,
                  isPinned: deletedNote.isPinned,
                });
                await refreshBoard({ force: true, quiet: true });
              } catch (err) {
                showToast(
                  err instanceof Error ? err.message : 'تعذر استرجاع المذكرة.',
                  undefined,
                  undefined,
                  'error',
                );
              }
            }
          : undefined,
      );
    }
  };

  const handleParkNote = async (payload: {
    title: string;
    body?: string | null;
    url?: string | null;
    goalId?: string | null;
  }) => {
    const tempId = createTempId('note');
    const res = await engine.runOptimistic({
      apply: (snap) =>
        applyParkNote(snap, makeOptimisticNote(snap, tempId, payload)),
      request: () => dihnApi.parkCapture(payload),
      reconcile: (snap, serverNote) => reconcileNote(snap, serverNote, tempId),
      errorMessage: 'تعذر حفظ المذكرة.',
    });
    if (res.ok) {
      showToast('حُفظت في خزنة الذاكرة.');
    }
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
    await engine.runOptimistic({
      apply: (snap) => applyUpdateNote(snap, noteId, payload),
      request: () => dihnApi.updateMemoryNote(noteId, payload),
      reconcile: (snap, serverNote) => reconcileNote(snap, serverNote),
      errorMessage: 'تعذر تحديث المذكرة.',
    });
  };

  const handleSaveNightBrief = async (payload: {
    taskId?: string | null;
    firstMoveTitle?: string;
    morningEnergy: MorningEnergy;
  }) => {
    const tempId = createTempId('nb');
    const res = await engine.runOptimistic({
      apply: (snap) =>
        applyUpsertNightBrief(
          snap,
          makeOptimisticNightBrief(snap, tempId, payload),
        ),
      request: () => dihnApi.upsertNightBrief(payload),
      reconcile: (snap, saved) => applyUpsertNightBrief(snap, saved),
      errorMessage: 'تعذر حفظ خطة غدٍ.',
    });
    if (res.ok) {
      showToast('حُفظت خطة غدٍ وستظهر عند الفجر.');
    }
  };

  const handleClearNightBrief = async () => {
    const res = await engine.runOptimistic({
      apply: (snap) => applyClearNightBrief(snap),
      request: () => dihnApi.deleteNightBrief(),
      errorMessage: 'تعذر إلغاء خطة غدٍ.',
    });
    if (res.ok) {
      showToast('تم إلغاء خطة غدٍ.');
    }
  };

  const handleCreateGoal = async (
    title: string,
    horizon: GoalHorizon,
    targetAt?: string | null,
  ) => {
    const tempId = createTempId('goal');
    const res = await engine.runOptimistic({
      apply: (snap) =>
        applyCreateGoal(
          snap,
          makeOptimisticGoal(snap, tempId, { title, horizon, targetAt }),
        ),
      request: () => dihnApi.createGoal({ title, horizon, targetAt }),
      reconcile: (snap, created) => reconcileGoal(snap, created, tempId),
      errorMessage: 'تعذر إضافة الهدف.',
    });
    if (res.ok) {
      if (res.value.status === GoalStatus.PAUSED) {
        showToast('الأهداف النشطة مكتملة. وُضع الهدف الجديد في المؤجلة.');
      } else {
        showToast('تمت إضافة الهدف.');
      }
    }
  };

  // AI-generated action: pending feedback, no fabricated next step
  const handleGoalNextStep = async (goalId: string) => {
    try {
      const created = await dihnApi.generateGoalNextStep(goalId);
      engine.applyConfirmedUpdate((current) => reconcileTask(current, created));
      showToast('أُضيفت الخطوة المقترحة في «لاحقاً».');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر اقتراح الخطوة التالية حالياً.',
        undefined,
        undefined,
        'error',
        () => handleGoalNextStep(goalId),
      );
    }
  };

  const handleSwapGoalToSpotlight = async (
    pausedGoalId: string,
    spotlightGoalId?: string,
  ) => {
    const res = await engine.runOptimistic({
      apply: (snap) =>
        applyUpdateGoal(snap, pausedGoalId, {
          status: GoalStatus.SPOTLIGHT,
          swapWithGoalId: spotlightGoalId,
        }),
      request: () =>
        dihnApi.updateGoal(pausedGoalId, {
          status: GoalStatus.SPOTLIGHT,
          swapWithGoalId: spotlightGoalId,
        }),
      errorMessage: 'تعذر تحديث الأهداف النشطة.',
      backgroundRefresh: scheduleQuietRefresh,
    });
    if (res.ok) {
      showToast('تم تحديث الأهداف النشطة.');
    }
  };

  const handleCompleteGoal = async (goalId: string) => {
    const res = await engine.runOptimistic({
      apply: (snap) =>
        applyUpdateGoal(snap, goalId, { status: GoalStatus.COMPLETED }),
      request: () =>
        dihnApi.updateGoal(goalId, { status: GoalStatus.COMPLETED }),
      reconcile: (snap, updated) => reconcileGoal(snap, updated),
      errorMessage: 'تعذر إتمام الهدف.',
    });
    if (res.ok) {
      showToast('إنجاز رائع! اكتمل الهدف بنجاح.', async () => {
        try {
          await dihnApi.updateGoal(goalId, { status: GoalStatus.SPOTLIGHT });
          await refreshBoard({ force: true, quiet: true });
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : 'تعذر التراجع عن إتمام الهدف.',
            undefined,
            undefined,
            'error',
          );
        }
      });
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
    const res = await engine.runOptimistic({
      apply: (snap) => applyTaskFieldsUpdate(snap, taskId, payload),
      request: () => dihnApi.updateTask(taskId, payload),
      reconcile: (snap, serverTask) => reconcileTask(snap, serverTask),
      errorMessage: 'تعذر تحديث المهمة.',
      backgroundRefresh:
        payload.dueAt !== undefined ? scheduleQuietRefresh : undefined,
    });
    if (res.ok) {
      showToast('تم تحديث المهمة.');
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    const res = await engine.runOptimistic({
      apply: (snap) => applyDeleteTask(snap, taskId),
      request: () => dihnApi.deleteTask(taskId),
      errorMessage: 'تعذر حذف المهمة.',
    });
    if (res.ok) {
      showToast('تم حذف المهمة بهدوء.');
    }
  };

  const handleUpdateGoal = async (
    goalId: string,
    payload: { title: string; horizon: GoalHorizon; targetAt?: string | null },
  ) => {
    const res = await engine.runOptimistic({
      apply: (snap) => applyUpdateGoal(snap, goalId, payload),
      request: () => dihnApi.updateGoal(goalId, payload),
      reconcile: (snap, updated) => reconcileGoal(snap, updated),
      errorMessage: 'تعذر تحديث الهدف.',
      backgroundRefresh:
        payload.targetAt !== undefined ? scheduleQuietRefresh : undefined,
    });
    if (res.ok) {
      showToast('تم تحديث الهدف.');
    }
  };

  const handleDeleteGoal = async (goalId: string) => {
    const res = await engine.runOptimistic({
      apply: (snap) => applyDeleteGoal(snap, goalId),
      request: () => dihnApi.deleteGoal(goalId),
      errorMessage: 'تعذر حذف الهدف.',
    });
    if (res.ok) {
      showToast('تم حذف الهدف مع إبقاء مهامه محفوظةً لك.');
    }
  };

  const handleSweepAllStale = async (action: StaleSweepAction) => {
    const sweptTasks =
      action === StaleSweepAction.LET_GO
        ? (board?.staleYesterday ?? []).map((t) => ({ id: t.id, bucket: t.bucket }))
        : [];
    const res = await engine.runOptimistic({
      apply: (snap) => applySweepStaleTasks(snap, action),
      request: () => dihnApi.sweepStaleTasks(action),
      errorMessage: 'تعذر ترتيب المهام السابقة.',
      backgroundRefresh: scheduleQuietRefresh,
    });
    if (res.ok) {
      showToast(
        `تم ترتيب ${res.value.affectedCount} مهام سابقة بنظافة.`,
        sweptTasks.length > 0
          ? async () => {
              try {
                await Promise.all(
                  sweptTasks.map((t) =>
                    dihnApi.updateTask(t.id, { bucket: t.bucket }),
                  ),
                );
                await refreshBoard({ force: true, quiet: true });
              } catch (err) {
                showToast(
                  err instanceof Error
                    ? err.message
                    : 'تعذر استرجاع المهام السابقة.',
                  undefined,
                  undefined,
                  'error',
                );
              }
            }
          : undefined,
      );
    }
  };

  const handleKeepYesterday = async (taskId: string) => {
    const res = await engine.runOptimistic({
      apply: (snap) => applyKeepYesterdayTask(snap, taskId),
      request: () => dihnApi.updateTask(taskId, {}),
      reconcile: (snap, serverTask) => reconcileTask(snap, serverTask),
      errorMessage: 'تعذر تثبيت المهمة لليوم.',
    });
    if (res.ok) {
      showToast('ثبّتنا المهمة لليوم بهدوء.');
    }
  };

  const handleParkYesterday = async (task: TaskDto) => {
    await parkTaskWithUndo(task, 'نُقلت المهمة إلى «خزنة الذاكرة».');
  };

  const handleLetGoYesterday = async (task: TaskDto) => {
    const prevBucket = task.bucket;
    const res = await engine.runOptimistic({
      apply: (snap) => applyMoveTaskBucket(snap, task.id, TaskBucket.LET_GO),
      request: () => dihnApi.updateTask(task.id, { bucket: TaskBucket.LET_GO }),
      errorMessage: 'تعذر التخلي عن المهمة.',
      backgroundRefresh: scheduleQuietRefresh,
    });
    if (res.ok) {
      showToast('تم التخلي عنها بسلام. صفحة نظيفة.', async () => {
        await engine.runOptimistic({
          apply: (snap) => applyMoveTaskBucket(snap, task.id, prevBucket),
          request: () => dihnApi.updateTask(task.id, { bucket: prevBucket }),
          reconcile: (snap, t) => reconcileTask(snap, t),
          errorMessage: 'تعذر التراجع عن التخلي.',
          backgroundRefresh: scheduleQuietRefresh,
        });
      });
    }
  };

  const handleStartSession = async (
    mode: FocusSessionMode,
    plannedSeconds?: number,
    freeSession = false,
    anchor?: { targetEndAt?: string; anchorLabel?: string },
  ) => {
    const tempSessionId = createTempId('session');
    const shouldAutoPlay = Boolean(
      board?.focusProfile.autoPlayAudioOnFocus &&
        board.focusProfile.soundscape !== SoundscapeType.OFF,
    );
    const soundscapeType = board?.focusProfile.soundscape ?? SoundscapeType.BROWN;

    if (shouldAutoPlay) {
      const engineAudio = getSoundEngine();
      engineAudio.start(soundscapeType);
      setSoundscapePlaying(engineAudio.isPlaying);
    }

    await engine.startSessionOptimistic({
      tempSessionId,
      apply: (snap) =>
        applySetActiveSession(
          snap,
          makeOptimisticFocusSession(snap, tempSessionId, {
            taskId: !freeSession ? snap.board.nowTask?.id : undefined,
            freeSession,
            mode,
            plannedSeconds,
            targetEndAt: anchor?.targetEndAt ?? null,
            anchorLabel: anchor?.anchorLabel ?? null,
          }),
        ),
      request: () =>
        dihnApi.startFocusSession({
          taskId: !freeSession ? board?.nowTask?.id : undefined,
          freeSession,
          mode,
          plannedSeconds,
          ...(anchor?.targetEndAt ? { targetEndAt: anchor.targetEndAt } : {}),
          ...(anchor?.anchorLabel ? { anchorLabel: anchor.anchorLabel } : {}),
        }),
      reconcile: (snap, session) => applySetActiveSession(snap, session),
      onRollback: () => {
        if (shouldAutoPlay) {
          getSoundEngine().stop();
          setSoundscapePlaying(false);
        }
      },
      errorMessage: 'تعذر بدء جلسة التركيز.',
    });
  };

  const handlePauseSession = async (sessionId: string) => {
    const wasPlaying = soundscapePlaying;
    resumeSoundscapeAfterPauseRef.current = wasPlaying;
    if (wasPlaying) {
      getSoundEngine().stop();
      setSoundscapePlaying(false);
    }
    await engine.runSessionMutation({
      sessionId,
      apply: (snap) => applyPauseSession(snap),
      request: (resolvedId) => dihnApi.pauseFocusSession(resolvedId),
      reconcile: (snap, session) => applySetActiveSession(snap, session),
      onRollback: () => {
        if (wasPlaying) {
          resumeSoundscapeAfterPauseRef.current = false;
          restartSoundscape();
        }
      },
      errorMessage: 'تعذر إيقاف الجلسة مؤقتاً.',
    });
  };

  const handleResumeSession = async (sessionId: string) => {
    const shouldResumeSound =
      resumeSoundscapeAfterPauseRef.current ||
      Boolean(
        board?.focusProfile.autoPlayAudioOnFocus &&
          board.focusProfile.soundscape !== SoundscapeType.OFF,
      );
    const soundscapeType =
      board?.focusProfile.soundscape &&
      board.focusProfile.soundscape !== SoundscapeType.OFF
        ? board.focusProfile.soundscape
        : SoundscapeType.BROWN;

    if (shouldResumeSound) {
      resumeSoundscapeAfterPauseRef.current = false;
      restartSoundscape(soundscapeType);
    }
    await engine.runSessionMutation({
      sessionId,
      apply: (snap) => applyResumeSession(snap),
      request: (resolvedId) => dihnApi.resumeFocusSession(resolvedId),
      reconcile: (snap, session) => applySetActiveSession(snap, session),
      onRollback: () => {
        if (shouldResumeSound) {
          resumeSoundscapeAfterPauseRef.current = true;
          getSoundEngine().stop();
          setSoundscapePlaying(false);
        }
      },
      errorMessage: 'تعذر استئناف الجلسة.',
    });
  };

  const handleExtendSession = async (
    sessionId: string,
    opts: { addSeconds?: number; switchToOpen?: boolean },
  ) => {
    const hadAnchor = Boolean(focusStats?.activeSession?.targetEndAt);
    const res = await engine.runSessionMutation({
      sessionId,
      apply: (snap) => applyExtendSession(snap, opts),
      request: (resolvedId) => dihnApi.extendFocusSession(resolvedId, opts),
      reconcile: (snap, session) => applySetActiveSession(snap, session),
      errorMessage: 'تعذر تعديل مدة الجلسة.',
    });
    if (res.ok) {
      if (opts.switchToOpen) {
        showToast('تحولت الجلسة إلى الوضع المفتوح.');
      } else if ((opts.addSeconds ?? 0) < 0) {
        showToast(
          hadAnchor
            ? 'تم تعديل الوقت وتحويل الجلسة لمؤقت يدوي.'
            : 'تم تقليص مدة الجلسة.',
        );
      } else {
        showToast(
          hadAnchor
            ? 'تم تمديد الوقت وتحويل الجلسة لمؤقت يدوي.'
            : 'تمدّدت الجلسة بنجاح.',
        );
      }
    }
  };

  const handleFinishSession = async (
    sessionId: string,
    opts?: { status?: FocusSessionStatus; overrideMinutes?: number },
  ) => {
    const wasPlaying = soundscapePlaying;
    resumeSoundscapeAfterPauseRef.current = false;
    if (wasPlaying) {
      getSoundEngine().stop();
      setSoundscapePlaying(false);
    }
    const res = await engine.runSessionMutation({
      sessionId,
      apply: (snap) => applyFinishSessionOptimistic(snap),
      request: (resolvedId) => dihnApi.finishFocusSession(resolvedId, opts),
      reconcile: (snap, finished) => reconcileFinishedSession(snap, finished),
      onRollback: () => {
        if (wasPlaying) {
          restartSoundscape();
        }
      },
      errorMessage: 'تعذر إنهاء الجلسة.',
      backgroundRefresh: scheduleQuietRefresh,
    });
    if (res.ok) {
      if (res.value.actualSeconds >= 60) {
        const mins = Math.max(1, Math.round(res.value.actualSeconds / 60));
        showToast(`سُجّلت ${mins} دقيقة تركيز في إيقاعك اليوم.`);
      } else {
        showToast('تم إغلاق الجلسة (أقل من دقيقة لا يُحسب).');
      }
    }
  };

  const handleCreateRecurringStep = async (
    goalId: string,
    title: string,
    cadence: RecurrenceCadence,
  ) => {
    const tempId = createTempId('rec');
    const res = await engine.runOptimistic({
      apply: (snap) =>
        applyCreateRecurringStep(snap, goalId, {
          id: tempId,
          goalId,
          title,
          entryStep: 'افتح الخطوة الأولى لمدة دقيقتين فقط',
          estimatedMinutes: 10,
          cadence,
          isActive: true,
          completedToday: false,
          createdAt: new Date().toISOString(),
        }),
      request: () => dihnApi.createRecurringStep(goalId, { title, cadence }),
      reconcile: (snap, step) =>
        reconcileRecurringStep(snap, goalId, step, tempId),
      errorMessage: 'تعذر إضافة الخطوة اليومية.',
    });
    if (res.ok) {
      showToast('أُضيفت الخطوة اليومية وستظهر تلقائياً في مساحتك.');
    }
  };

  const handleToggleRecurringStep = async (
    goalId: string,
    stepId: string,
    isActive: boolean,
  ) => {
    const res = await engine.runOptimistic({
      apply: (snap) =>
        applyUpdateRecurringStep(snap, goalId, stepId, { isActive }),
      request: () => dihnApi.updateRecurringStep(goalId, stepId, { isActive }),
      reconcile: (snap, step) => reconcileRecurringStep(snap, goalId, step),
      errorMessage: 'تعذر تحديث الخطوة اليومية.',
    });
    if (res.ok) {
      showToast(
        isActive ? 'تم استئناف الخطوة اليومية.' : 'تم إيقاف الخطوة اليومية مؤقتاً.',
      );
    }
  };

  const handleDeleteRecurringStep = async (goalId: string, stepId: string) => {
    const deletedStep = board?.goals.spotlight
      .find((g) => g.id === goalId)
      ?.recurringSteps.find((s) => s.id === stepId);
    const res = await engine.runOptimistic({
      apply: (snap) => applyDeleteRecurringStep(snap, goalId, stepId),
      request: () => dihnApi.deleteRecurringStep(goalId, stepId),
      errorMessage: 'تعذر حذف الخطوة المتكررة.',
    });
    if (res.ok) {
      showToast(
        'تم حذف الخطوة المتكررة.',
        deletedStep
          ? async () => {
              try {
                await dihnApi.createRecurringStep(goalId, {
                  title: deletedStep.title,
                  entryStep: deletedStep.entryStep,
                  estimatedMinutes: deletedStep.estimatedMinutes,
                  cadence: deletedStep.cadence,
                });
                await refreshBoard({ force: true, quiet: true });
              } catch (err) {
                showToast(
                  err instanceof Error
                    ? err.message
                    : 'تعذر استرجاع الخطوة المتكررة.',
                  undefined,
                  undefined,
                  'error',
                );
              }
            }
          : undefined,
      );
    }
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

  const handleTestAiKey = (provider: AiProviderName) => {
    return dihnApi.testAiKey(provider);
  };

  const handleOnboardingComplete = async (payload: {
    coachingTone: CoachingTone;
    sensoryTheme: SensoryTheme;
    timerStyle: VisualTimerStyle;
    soundscape: SoundscapeType;
    currentEnergy: EnergyState;
    firstDumpText?: string;
  }) => {
    const prevTheme = board?.focusProfile.sensoryTheme;
    applyThemeToDocument(payload.sensoryTheme);
    try {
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
      await refreshBoard({ force: true, quiet: true });
      showToast('مساحتك جاهزة على مقاسك الآن!');
    } catch (err) {
      if (prevTheme) applyThemeToDocument(prevTheme);
      showToast(
        err instanceof Error ? err.message : 'تعذر حفظ تفضيلات البداية.',
        undefined,
        undefined,
        'error',
      );
    }
  };

  const handleOnboardingSkip = async () => {
    try {
      await dihnApi.updateFocusProfile({ onboardingCompleted: true });
      setOnboardingOverrideOpen(false);
      await refreshBoard({ force: true, quiet: true });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر تخطي المقدمة حالياً.',
        undefined,
        undefined,
        'error',
      );
    }
  };

  sessionActionsRef.current = {
    pause: (id) => handlePauseSession(id),
    resume: (id) => handleResumeSession(id),
    finish: (id) => handleFinishSession(id),
  };

  useEffect(() => {
    const controller = getNotificationController();
    const activeSession = focusStats?.activeSession ?? null;
    const notificationsEnabled = board?.focusProfile.notificationsEnabled ?? false;

    const runSync = (isPeriodic = false) => {
      void controller.sync(
        {
          session: activeSession,
          soundscapePlaying,
          notificationsEnabled,
          onPauseSession: (id) => sessionActionsRef.current.pause(id),
          onResumeSession: (id) => sessionActionsRef.current.resume(id),
        },
        isPeriodic,
      );
    };

    runSync(false);

    if (!activeSession || activeSession.status !== FocusSessionStatus.ACTIVE) {
      return;
    }

    const intervalId = setInterval(() => {
      runSync(true);
    }, 60_000);
    return () => clearInterval(intervalId);
  }, [
    focusStats?.activeSession,
    soundscapePlaying,
    board?.focusProfile.notificationsEnabled,
    getNotificationController,
  ]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }
    const handleSwMessage = (event: MessageEvent) => {
      const msg = event.data as
        | { type?: unknown; action?: unknown; sessionId?: unknown }
        | undefined;
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'DIHN_FOCUS_SW_AUTH_EXPIRED') {
        soundscapeRef.current?.stop();
        setSoundscapePlaying(false);
        void notificationControllerRef.current?.clear();
        clearStoredAuthToken();
        engine.clear();
        router.replace('/login');
        return;
      }

      if (
        msg.type === 'DIHN_FOCUS_NOTIFICATION_CLOSED' &&
        typeof msg.sessionId === 'string'
      ) {
        getNotificationController().markDismissed(msg.sessionId);
        return;
      }

      if (
        msg.type === 'DIHN_FOCUS_SW_ACTION' &&
        typeof msg.sessionId === 'string' &&
        typeof msg.action === 'string'
      ) {
        if (msg.action === 'pause') {
          void sessionActionsRef.current.pause(msg.sessionId);
        } else if (msg.action === 'resume') {
          void sessionActionsRef.current.resume(msg.sessionId);
        } else if (msg.action === 'finish') {
          void sessionActionsRef.current.finish(msg.sessionId);
        }
        return;
      }

      if (msg.type === 'DIHN_FOCUS_SW_SYNC_REQUIRED') {
        if (msg.action === 'finish' || msg.action === 'pause') {
          soundscapeRef.current?.stop();
          setSoundscapePlaying(false);
        }
        void refreshBoardRef.current({ force: true, quiet: true });
      }
    };

    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, [engine, getNotificationController, router]);

  const isFocusDimmed =
    focusStats?.activeSession?.status === FocusSessionStatus.ACTIVE;
  const hasAnyAiKey = aiKeys.some((k) => k.configured);
  const inTunnel = Boolean(tunnelMode && board);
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
    <main
      data-energy={currentEnergy}
      className="workspace-shell min-h-screen px-3 py-4 sm:px-8 sm:py-8"
    >
      <div className="max-w-5xl mx-auto space-y-4 sm:space-y-6">
        {/* Top Calm Identity + Live Energy + Search + Pulse + Settings */}
        {!inTunnel ? (
          <header className="space-y-3 sm:space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2.5">
                  <DihnLogo variant="lockup" size="md" />
                  <span className="text-xs text-[var(--text-muted)]">
                    {localHour !== null && profile
                      ? getGreeting(profile.coachingTone, currentUser?.name, localHour)
                      : 'مساحتك للتركيز'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs">
                <div ref={energyMenuRef} className="relative">
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={energyMenuOpen}
                    onClick={() => setEnergyMenuOpen((v) => !v)}
                    title="تحديد حالة الطاقة الحالية"
                    className="pressable min-h-[36px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl surface-card text-[var(--text-primary)] font-medium smooth-t"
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
                    <ChevronDown
                      className={`w-3 h-3 text-[var(--text-muted)] transition-transform ${
                        energyMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {energyMenuOpen ? (
                    <div
                      role="menu"
                      aria-label="اختيار حالة الطاقة"
                      className="panel-in absolute top-full start-0 mt-2 z-40 w-60 max-w-[calc(100vw-1.5rem)] rounded-2xl surface-panel p-2 shadow-2xl space-y-1 text-xs"
                    >
                      {ENERGY_OPTIONS.map((opt) => {
                        const active = currentEnergy === opt.value;
                        const OptIcon =
                          opt.value === EnergyState.HEAVY
                            ? Battery
                            : opt.value === EnergyState.FLOW
                              ? Flame
                              : BatteryCharging;
                        const optColor =
                          opt.value === EnergyState.HEAVY
                            ? 'var(--win-text)'
                            : opt.value === EnergyState.FLOW
                              ? 'var(--accent-text)'
                              : 'var(--text-primary)';
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="menuitemradio"
                            aria-checked={active}
                            onClick={() => void handleSelectEnergy(opt.value)}
                            className="pressable w-full min-h-[44px] px-2.5 py-2 rounded-xl border text-start flex items-center justify-between gap-2 smooth-t"
                            style={{
                              background: active ? 'var(--accent-soft)' : 'transparent',
                              borderColor: active ? 'var(--accent-border)' : 'transparent',
                            }}
                          >
                            <div className="flex items-start gap-2 min-w-0">
                              <OptIcon
                                className="w-4 h-4 shrink-0 mt-0.5"
                                style={{ color: optColor }}
                              />
                              <div className="space-y-0.5 min-w-0">
                                <div className="font-bold text-[var(--text-primary)]">
                                  {opt.label}
                                </div>
                                <div className="text-xs text-[var(--text-muted)] leading-snug">
                                  {opt.hint}
                                </div>
                              </div>
                            </div>
                            {active ? (
                              <Check
                                className="w-3.5 h-3.5 shrink-0"
                                style={{ color: 'var(--accent-text)' }}
                              />
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  className="min-h-[36px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)] smooth-t"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>بحث</span>
                  <kbd className="hidden md:inline text-xs opacity-70 font-mono">
                    Ctrl+K
                  </kbd>
                </button>

                <button
                  type="button"
                  onClick={() => setPulseOpen(true)}
                  className="min-h-[36px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)] smooth-t"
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
                  className="min-h-[36px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)] smooth-t relative"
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
            role="alert"
            className="rounded-2xl p-4 surface-danger text-xs flex items-center justify-between gap-3"
          >
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void refreshBoard();
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-lg cta-danger font-semibold shrink-0"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : null}

        {loading || !board || !profile ? (
          <div className="space-y-4">
            {slowLoad ? (
              <div className="rounded-2xl px-4 py-2.5 surface-card text-xs text-[var(--text-secondary)] text-center">
                جاري تشغيل الخادم، قد يستغرق ثوانٍ عند أول فتح.
              </div>
            ) : null}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8">
              <div className="lg:col-span-7 surface-monolith rounded-2xl sm:rounded-3xl h-72 sm:h-80 animate-pulse" />
              <div className="lg:col-span-5 surface-rail rounded-2xl sm:rounded-3xl h-72 sm:h-80 animate-pulse" />
            </div>
          </div>
        ) : inTunnel ? (
          <div className="max-w-2xl mx-auto min-h-[82vh] flex flex-col justify-center space-y-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[var(--text-muted)]">
                وضع النفق
              </span>
              <button
                type="button"
                onClick={() => setTunnelMode(false)}
                className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl surface-card text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] smooth-t"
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
              soundVolume={soundVolume}
              celebratingWin={celebratingWin}
              onToggleTunnelMode={() => setTunnelMode(false)}
              onToggleSoundscape={handleToggleSoundscape}
              onSoundVolumeChange={handleSoundVolumeChange}
              onSelectSoundscape={handleSelectSoundscape}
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
              onEnableNotifications={() =>
                handleUpdateProfile({ notificationsEnabled: true })
              }
              onOpenPrayerSettings={() => setSettingsOpen(true)}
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
                  soundVolume={soundVolume}
                  celebratingWin={celebratingWin}
                  onToggleTunnelMode={() => setTunnelMode(true)}
                  onToggleSoundscape={handleToggleSoundscape}
                  onSoundVolumeChange={handleSoundVolumeChange}
                  onSelectSoundscape={handleSelectSoundscape}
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
                  onEnableNotifications={() =>
                    handleUpdateProfile({ notificationsEnabled: true })
                  }
                  onOpenPrayerSettings={() => setSettingsOpen(true)}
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
          onTestKey={handleTestAiKey}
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
          if (board) setTunnelMode((v) => !v);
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

      {toasts.length > 0 ? (
        <div className="fixed bottom-4 inset-x-3 sm:inset-x-auto sm:bottom-6 sm:start-6 z-50 flex flex-col gap-2 max-w-md">
          {toasts.map((item) => {
            const isError = item.variant === 'error';
            return (
              <div
                key={item.id}
                role={isError ? 'alert' : 'status'}
                className="toast-in surface-panel rounded-2xl px-4 py-3 shadow-2xl flex items-center justify-between gap-3 text-xs border"
                style={{
                  borderColor: isError
                    ? 'var(--danger-border)'
                    : 'var(--border-subtle)',
                  background: isError
                    ? 'color-mix(in srgb, var(--danger) 14%, var(--bg-surface))'
                    : undefined,
                }}
              >
                <span
                  className="flex items-center gap-2"
                  style={{
                    color: isError
                      ? 'var(--danger-text)'
                      : 'var(--text-primary)',
                  }}
                >
                  {isError ? <AlertCircle className="w-4 h-4 shrink-0" /> : null}
                  <span>{item.message}</span>
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {item.retry ? (
                    <button
                      type="button"
                      onClick={async () => {
                        const retryFn = item.retry;
                        engine.dismissToast(item.id);
                        if (retryFn) await retryFn();
                      }}
                      className="font-bold hover:underline"
                      style={{ color: 'var(--danger-text)' }}
                    >
                      إعادة المحاولة
                    </button>
                  ) : null}
                  {item.action ? (
                    <button
                      type="button"
                      onClick={async () => {
                        const run = item.action?.run;
                        engine.dismissToast(item.id);
                        if (run) await run();
                      }}
                      className="font-bold hover:underline"
                      style={{ color: 'var(--win-text)' }}
                    >
                      {item.action.label}
                    </button>
                  ) : null}
                  {item.undo ? (
                    <button
                      type="button"
                      onClick={async () => {
                        const undoFn = item.undo;
                        engine.dismissToast(item.id);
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
                    onClick={() => engine.dismissToast(item.id)}
                    className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </main>
  );
}
