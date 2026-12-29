'use client';

import {
  CheckpointItemDto,
  computeNextPrayerAnchor,
  findPrayerCityByKey,
  FocusProfileDto,
  FocusSessionDto,
  FocusSessionMode,
  FocusSessionStatus,
  GoalDto,
  inferDefaultPrayerLocationFromTimezone,
  MAX_CUSTOM_FOCUS_MINUTES,
  MIN_FOCUS_SESSION_MINUTES,
  SavePointDto,
  SoundscapeType,
  TaskDto,
  TaskEnergyCost,
} from '@adhd-sec-brain/shared';
import {
  ArrowRightLeft,
  Bell,
  BellOff,
  Bookmark,
  CalendarPlus,
  Check,
  ChevronDown,
  Coffee,
  Compass,
  ExternalLink,
  Headphones,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { getBrowserTimeZone } from '../lib/api-client';
import {
  getEmptyNowCopy,
  getEnergyGuidance,
  getHyperfocusCheckMessage,
  getSparkCompleteMessage,
} from '../lib/coaching-copy';
import {
  playBreathingCompleteChime,
  playGentleFocusChime,
  playSoftTick,
  playSparkIgniteChime,
} from '../lib/focus-chime';
import { isMobileOrStandaloneClient } from '../lib/focus-notification-controller';
import {
  downloadDeadlineIcs,
  isBrowserNotificationSupported,
  requestBrowserNotificationPermission,
  sendGentleNotification,
} from '../lib/nudges';
import { isTempId } from '../lib/optimistic-workspace-engine';
import { SOUNDSCAPE_LABELS } from '../lib/soundscape-engine';
import { BreathingOrb } from './breathing-orb';
import { ItemActionsMenu } from './item-actions-menu';
import { VisualTimer } from './visual-timer';
import { WinSparkBurst } from './win-spark-burst';

interface Props {
  nowTask: TaskDto | null;
  goals: GoalDto[];
  upcomingCheckpoints: CheckpointItemDto[];
  latestWorkspaceSavePoint: SavePointDto | null;
  activeSession: FocusSessionDto | null;
  focusProfile: FocusProfileDto;
  isCurrentlyPeakWindow: boolean;
  hasEasierCandidate: boolean;
  focusDimmed: boolean;
  tunnelMode: boolean;
  soundscapePlaying: boolean;
  soundVolume: number;
  celebratingWin: boolean;
  onToggleTunnelMode: () => void;
  onToggleSoundscape: () => void;
  onSoundVolumeChange: (volume: number) => void;
  onSelectSoundscape: (type: SoundscapeType) => void;
  onPickEasierTask: () => Promise<void>;
  onPullCheckpointTask: (taskId: string) => Promise<void>;
  onSavePoint: (
    task: TaskDto,
    recapText: string,
    nextTwoMinStep: string,
  ) => Promise<void>;
  onStartSession: (
    mode: FocusSessionMode,
    plannedSeconds?: number,
    freeSession?: boolean,
    anchor?: { targetEndAt?: string; anchorLabel?: string },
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
    payload: {
      title: string;
      entryStep: string;
      estimatedMinutes: number;
      energyCost?: TaskEnergyCost;
      goalId?: string | null;
      dueAt?: string | null;
    },
  ) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onEnableNotifications?: () => Promise<void>;
  onOpenPrayerSettings?: () => void;
}

const PRESETS: Array<{
  key: string;
  minutes: number;
  label: string;
  mode: FocusSessionMode;
  seconds?: number;
}> = [
  { key: 'spark', minutes: 2, label: '٢ د شرارة', mode: FocusSessionMode.SPARK, seconds: 120 },
  { key: '15m', minutes: 15, label: '١٥ د', mode: FocusSessionMode.TIMED, seconds: 900 },
  { key: '25m', minutes: 25, label: '٢٥ د', mode: FocusSessionMode.TIMED, seconds: 1500 },
  { key: '45m', minutes: 45, label: '٤٥ د', mode: FocusSessionMode.TIMED, seconds: 2700 },
  { key: 'open', minutes: 0, label: 'مفتوح', mode: FocusSessionMode.OPEN },
];

const BREAK_SECONDS = 300;

const ENERGY_COST_LABEL: Record<TaskEnergyCost, string> = {
  [TaskEnergyCost.LOW]: 'خفيفة',
  [TaskEnergyCost.MEDIUM]: 'متوسطة',
  [TaskEnergyCost.HIGH]: 'عميقة',
};

function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

function getPresetKeyForEnergyAndMinutes(
  currentEnergy: FocusProfileDto['currentEnergy'],
  defaultFocusMinutes: number,
): string {
  if (currentEnergy === 'HEAVY') return 'spark';
  if (currentEnergy === 'FLOW' && defaultFocusMinutes < 25) {
    return '25m';
  }
  const matched = PRESETS.find((p) => p.minutes === defaultFocusMinutes);
  return matched ? matched.key : 'custom';
}

function getInitialCustomMinutes(defaultFocusMinutes: number): number {
  const safe = Math.round(defaultFocusMinutes);
  if (!Number.isFinite(safe) || safe < MIN_FOCUS_SESSION_MINUTES) return 20;
  return Math.min(MAX_CUSTOM_FOCUS_MINUTES, safe);
}

function formatDurationLabelAr(minutes: number): string {
  if (minutes >= 60) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (m === 0) return `${h} س`;
    return `${h} س ${m} د`;
  }
  return `${minutes} د`;
}

export function NowFocusMonolith({
  nowTask,
  goals,
  upcomingCheckpoints,
  latestWorkspaceSavePoint,
  activeSession,
  focusProfile,
  isCurrentlyPeakWindow,
  hasEasierCandidate,
  focusDimmed,
  tunnelMode,
  soundscapePlaying,
  soundVolume,
  celebratingWin,
  onToggleTunnelMode,
  onToggleSoundscape,
  onSoundVolumeChange,
  onSelectSoundscape,
  onPickEasierTask,
  onPullCheckpointTask,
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
  onEnableNotifications,
  onOpenPrayerSettings,
}: Props) {
  const [selectedPresetKey, setSelectedPresetKey] = useState<string>(() =>
    getPresetKeyForEnergyAndMinutes(
      focusProfile.currentEnergy,
      focusProfile.defaultFocusMinutes,
    ),
  );
  const [customMinutes, setCustomMinutes] = useState<number>(() =>
    getInitialCustomMinutes(focusProfile.defaultFocusMinutes),
  );
  const [customMinutesDraft, setCustomMinutesDraft] = useState<string>(() =>
    String(getInitialCustomMinutes(focusProfile.defaultFocusMinutes)),
  );
  const [presetsExpanded, setPresetsExpanded] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [muted, setMuted] = useState(false);
  const [breatherSeconds, setBreatherSeconds] = useState<number | null>(null);
  const [checkedBreakItems, setCheckedBreakItems] = useState<string[]>([]);
  const [trimMinutesInput, setTrimMinutesInput] = useState<string>('45');
  const [dismissedHyperfocusSessionId, setDismissedHyperfocusSessionId] =
    useState<string | null>(null);
  const [notifPromptDismissed, setNotifPromptDismissed] = useState(false);
  const [showMobileNotifPrompt, setShowMobileNotifPrompt] = useState(false);
  const [soundMixerOpen, setSoundMixerOpen] = useState(false);
  const soundMixerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!soundMixerOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        soundMixerRef.current &&
        !soundMixerRef.current.contains(e.target as Node)
      ) {
        setSoundMixerOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setSoundMixerOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleEsc, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleEsc, true);
    };
  }, [soundMixerOpen]);

  useEffect(() => {
    if (
      !activeSession ||
      notifPromptDismissed ||
      !isMobileOrStandaloneClient() ||
      !isBrowserNotificationSupported()
    ) {
      setShowMobileNotifPrompt(false);
      return;
    }
    setShowMobileNotifPrompt(Notification.permission === 'default');
  }, [activeSession, notifPromptDismissed]);

  type RescuePanel = 'friction' | 'drifted' | 'savePoint' | 'close10' | null;
  const [activeRescue, setActiveRescue] = useState<RescuePanel>(null);
  const frictionOpen = activeRescue === 'friction';
  const driftedOpen = activeRescue === 'drifted';
  const savePointOpen = activeRescue === 'savePoint';
  const close10Open = activeRescue === 'close10';
  const [breatheSeconds, setBreatheSeconds] = useState<number | null>(null);
  const [saveRecap, setSaveRecap] = useState('');
  const [saveNextStep, setSaveNextStep] = useState('');
  const [distractionText, setDistractionText] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editEntryStep, setEditEntryStep] = useState('');
  const [editMinutes, setEditMinutes] = useState('5');
  const [editEnergyCost, setEditEnergyCost] = useState<TaskEnergyCost>(
    TaskEnergyCost.MEDIUM,
  );
  const [editGoalId, setEditGoalId] = useState<string>('');
  const [editDueAt, setEditDueAt] = useState<string>('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const chimedSessionKeyRef = useRef<string | null>(null);
  const hyperfocusNotifiedRef = useRef<string | null>(null);

  useEffect(() => {
    setActiveRescue(null);
    setBreatheSeconds(null);
    setSaveRecap('');
    setSaveNextStep('');
    setDistractionText('');
    setEditing(false);
    setConfirmDelete(false);
  }, [nowTask?.id]);

  useEffect(() => {
    if (!activeRescue) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setActiveRescue(null);
        setBreatheSeconds(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [activeRescue]);

  useEffect(() => {
    const nextKey = getPresetKeyForEnergyAndMinutes(
      focusProfile.currentEnergy,
      focusProfile.defaultFocusMinutes,
    );
    setSelectedPresetKey((prev) => (prev === 'prayer' ? prev : nextKey));
    const nextCustom = getInitialCustomMinutes(focusProfile.defaultFocusMinutes);
    setCustomMinutes(nextCustom);
    setCustomMinutesDraft(String(nextCustom));
  }, [focusProfile.currentEnergy, focusProfile.defaultFocusMinutes]);

  useEffect(() => {
    if (activeSession || !focusProfile.prayerPresetEnabled) return;
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => clearInterval(id);
  }, [activeSession, focusProfile.prayerPresetEnabled]);

  useEffect(() => {
    const hasWallClockAnchor = Boolean(activeSession?.targetEndAt);
    if (
      activeSession?.status !== FocusSessionStatus.ACTIVE &&
      !hasWallClockAnchor &&
      breatherSeconds === null &&
      (breatheSeconds === null || breatheSeconds <= 0)
    ) {
      return;
    }
    const id = setInterval(() => {
      setNowMs(Date.now());
      setBreatherSeconds((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          if (!muted) playGentleFocusChime();
          sendGentleNotification(
            'انتهت الاستراحة',
            'مستعد لخطوة دقيقتين بهدوء؟',
            focusProfile.notificationsEnabled,
          );
          return null;
        }
        return prev - 1;
      });
      setBreatheSeconds((prev) => {
        if (prev === null || prev <= 0) return prev;
        if (prev === 1 && !muted) {
          playBreathingCompleteChime();
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [
    activeSession?.status,
    activeSession?.targetEndAt,
    breatherSeconds,
    breatheSeconds,
    muted,
    focusProfile.notificationsEnabled,
  ]);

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

  const resolvedPrayerLocation = useMemo(() => {
    const savedCity = findPrayerCityByKey(focusProfile.prayerCityKey);
    if (
      focusProfile.prayerLat !== null &&
      focusProfile.prayerLng !== null &&
      focusProfile.prayerCalcMethod !== null
    ) {
      return {
        lat: focusProfile.prayerLat,
        lng: focusProfile.prayerLng,
        method: focusProfile.prayerCalcMethod,
        labelAr: savedCity?.labelAr ?? 'موقعك الحالي',
        isInferred: false,
      };
    }
    const inferred = inferDefaultPrayerLocationFromTimezone(getBrowserTimeZone());
    return {
      lat: inferred.lat,
      lng: inferred.lng,
      method: inferred.method,
      labelAr: inferred.labelAr,
      isInferred: true,
    };
  }, [
    focusProfile.prayerCityKey,
    focusProfile.prayerLat,
    focusProfile.prayerLng,
    focusProfile.prayerCalcMethod,
  ]);

  const nextPrayerAnchor = useMemo(() => {
    if (!focusProfile.prayerPresetEnabled) return null;
    return computeNextPrayerAnchor(new Date(nowMs), {
      lat: resolvedPrayerLocation.lat,
      lng: resolvedPrayerLocation.lng,
      method: resolvedPrayerLocation.method,
      bufferMinutes: focusProfile.prayerBufferMinutes,
    });
  }, [
    focusProfile.prayerPresetEnabled,
    focusProfile.prayerBufferMinutes,
    resolvedPrayerLocation,
    nowMs,
  ]);

  useEffect(() => {
    if (selectedPresetKey === 'prayer' && !focusProfile.prayerPresetEnabled) {
      setSelectedPresetKey(
        getPresetKeyForEnergyAndMinutes(
          focusProfile.currentEnergy,
          focusProfile.defaultFocusMinutes,
        ),
      );
    }
  }, [
    selectedPresetKey,
    focusProfile.prayerPresetEnabled,
    focusProfile.currentEnergy,
    focusProfile.defaultFocusMinutes,
  ]);

  const hasTargetEndAt = Boolean(activeSession?.targetEndAt);
  const targetEndMs = activeSession?.targetEndAt
    ? new Date(activeSession.targetEndAt).getTime()
    : null;
  const plannedSeconds = activeSession?.plannedSeconds ?? null;
  const isTimed =
    Boolean(activeSession) &&
    activeSession?.mode !== FocusSessionMode.OPEN &&
    (plannedSeconds !== null || targetEndMs !== null);

  const remainingSeconds = isTimed
    ? targetEndMs !== null
      ? Math.max(0, Math.floor((targetEndMs - nowMs) / 1000))
      : plannedSeconds !== null
        ? Math.max(0, plannedSeconds - elapsedSeconds)
        : 0
    : 0;

  const timedFinished =
    Boolean(activeSession) &&
    isTimed &&
    remainingSeconds === 0 &&
    activeSession?.status === FocusSessionStatus.ACTIVE;

  const hyperfocusThresholdSec =
    focusProfile.hyperfocusCheckMinutes !== null
      ? focusProfile.hyperfocusCheckMinutes * 60
      : null;

  const showHyperfocusCheck =
    Boolean(activeSession) &&
    activeSession?.status === FocusSessionStatus.ACTIVE &&
    hyperfocusThresholdSec !== null &&
    elapsedSeconds >= hyperfocusThresholdSec &&
    !timedFinished &&
    dismissedHyperfocusSessionId !== activeSession?.id;

  useEffect(() => {
    if (!activeSession || !timedFinished) return;
    const chimeKey = `${activeSession.id}:${activeSession.plannedSeconds ?? 0}`;
    if (chimedSessionKeyRef.current === chimeKey) return;
    chimedSessionKeyRef.current = chimeKey;
    if (!muted) {
      playGentleFocusChime();
    }
    sendGentleNotification(
      'انتهى مؤقت التركيز',
      nowTask ? `رائع! أنجزت شوطاً في: ${nowTask.title}` : 'انتهت جلسة التركيز بهدوء.',
      focusProfile.notificationsEnabled,
    );
  }, [
    activeSession,
    timedFinished,
    muted,
    nowTask,
    focusProfile.notificationsEnabled,
  ]);

  useEffect(() => {
    if (!showHyperfocusCheck || !activeSession) return;
    if (hyperfocusNotifiedRef.current === activeSession.id) return;
    hyperfocusNotifiedRef.current = activeSession.id;
    sendGentleNotification(
      'تفقّد لطيف للتركيز',
      getHyperfocusCheckMessage(
        focusProfile.coachingTone,
        Math.round(elapsedSeconds / 60),
      ),
      focusProfile.notificationsEnabled,
    );
  }, [
    showHyperfocusCheck,
    activeSession,
    elapsedSeconds,
    focusProfile.coachingTone,
    focusProfile.notificationsEnabled,
  ]);

  const activePreset =
    selectedPresetKey === 'prayer' && nextPrayerAnchor
      ? {
          key: 'prayer',
          minutes: nextPrayerAnchor.remainingMinutes,
          label: `حتى ${nextPrayerAnchor.prayerNameAr} (${formatDurationLabelAr(nextPrayerAnchor.remainingMinutes)})`,
          mode: FocusSessionMode.TIMED,
          seconds: nextPrayerAnchor.remainingSeconds,
        }
      : selectedPresetKey === 'custom'
        ? {
            key: 'custom',
            minutes: customMinutes,
            label: formatDurationLabelAr(customMinutes),
            mode: FocusSessionMode.TIMED,
            seconds: customMinutes * 60,
          }
        : PRESETS.find((p) => p.key === selectedPresetKey) ?? PRESETS[0];

  const activeSessionLabel = useMemo(() => {
    if (!activeSession?.anchorLabel) return undefined;
    return activeSession.status === FocusSessionStatus.PAUSED
      ? `متوقف مؤقتاً • حتى ${activeSession.anchorLabel}`
      : `حتى ${activeSession.anchorLabel}`;
  }, [activeSession?.anchorLabel, activeSession?.status]);

  const activeTotalDuration =
    targetEndMs !== null && activeSession
      ? Math.max(
          1,
          Math.floor((targetEndMs - new Date(activeSession.startedAt).getTime()) / 1000),
        )
      : plannedSeconds;

  const displaySeconds =
    breatherSeconds !== null
      ? breatherSeconds
      : activeSession
        ? isTimed
          ? remainingSeconds
          : elapsedSeconds
        : activePreset.seconds ?? 0;

  const progressRatio =
    breatherSeconds !== null
      ? breatherSeconds / BREAK_SECONDS
      : activeSession
        ? isTimed && activeTotalDuration
          ? remainingSeconds / activeTotalDuration
          : 1
        : 1;

  const applyCustomMinutes = (rawMinutes: number) => {
    const clamped = Math.min(
      MAX_CUSTOM_FOCUS_MINUTES,
      Math.max(MIN_FOCUS_SESSION_MINUTES, Math.round(rawMinutes)),
    );
    setCustomMinutes(clamped);
    setCustomMinutesDraft(String(clamped));
    setSelectedPresetKey('custom');
  };

  const handleStartPreset = async (free = false) => {
    setBreatherSeconds(null);
    setCheckedBreakItems([]);
    if (!muted) playSparkIgniteChime();
    setBusyAction('start');
    try {
      const now = Date.now();
      setNowMs(now);
      if (selectedPresetKey === 'prayer' && focusProfile.prayerPresetEnabled) {
        const freshAnchor = computeNextPrayerAnchor(new Date(now), {
          lat: resolvedPrayerLocation.lat,
          lng: resolvedPrayerLocation.lng,
          method: resolvedPrayerLocation.method,
          bufferMinutes: focusProfile.prayerBufferMinutes,
        });
        if (freshAnchor) {
          await onStartSession(
            FocusSessionMode.TIMED,
            freshAnchor.remainingSeconds,
            free,
            {
              targetEndAt: freshAnchor.targetEndAtIso,
              anchorLabel: freshAnchor.anchorLabel,
            },
          );
          return;
        }
      }
      await onStartSession(activePreset.mode, activePreset.seconds, free);
    } finally {
      setBusyAction(null);
    }
  };

  const handleStartSparkDirect = async () => {
    setBreatherSeconds(null);
    setCheckedBreakItems([]);
    setActiveRescue(null);
    setBreatheSeconds(null);
    if (!muted) playSparkIgniteChime();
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

  const startBreak = () => {
    setCheckedBreakItems([]);
    setBreatherSeconds(BREAK_SECONDS);
  };

  const soundscapeOptions: Array<{ type: SoundscapeType; label: string }> = [
    { type: SoundscapeType.BROWN, label: 'بنية' },
    { type: SoundscapeType.PINK, label: 'وردية' },
    { type: SoundscapeType.RAIN, label: 'مطر' },
    { type: SoundscapeType.OFF, label: 'إيقاف' },
  ];

  const displaySoundType =
    focusProfile.soundscape === SoundscapeType.OFF
      ? SoundscapeType.BROWN
      : focusProfile.soundscape;

  const soundControlButton = (
    <div ref={soundMixerRef} className="relative flex items-center">
      <button
        type="button"
        onClick={onToggleSoundscape}
        aria-pressed={soundscapePlaying}
        aria-label={
          soundscapePlaying
            ? `إيقاف صوت الخلفية: ${SOUNDSCAPE_LABELS[displaySoundType]}`
            : `تشغيل صوت الخلفية: ${SOUNDSCAPE_LABELS[displaySoundType]}`
        }
        title={
          soundscapePlaying
            ? `إيقاف ${SOUNDSCAPE_LABELS[displaySoundType]}`
            : `تشغيل ${SOUNDSCAPE_LABELS[displaySoundType]}`
        }
        className="pressable flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] px-2.5 py-1.5 rounded-s-lg text-xs font-medium border border-e-0 smooth-t"
        style={{
          background: soundscapePlaying ? 'var(--win-soft)' : 'var(--bg-card)',
          borderColor: soundscapePlaying ? 'var(--win-border)' : 'var(--border-subtle)',
          color: soundscapePlaying ? 'var(--win-text)' : 'var(--text-muted)',
        }}
      >
        {soundscapePlaying ? (
          <span className="inline-flex items-end gap-[2px] h-3.5 w-3.5 justify-center shrink-0" aria-hidden="true">
            <span className="eq-bar eq-bar-1 w-[2.5px] h-2.5 rounded-full" style={{ background: 'var(--win-text)' }} />
            <span className="eq-bar eq-bar-2 w-[2.5px] h-3.5 rounded-full" style={{ background: 'var(--win-text)' }} />
            <span className="eq-bar eq-bar-3 w-[2.5px] h-2 rounded-full" style={{ background: 'var(--win-text)' }} />
          </span>
        ) : (
          <Headphones className="w-4 h-4 shrink-0" />
        )}
        <span className="hidden sm:inline">
          {focusProfile.soundscape === SoundscapeType.OFF
            ? 'صوت الخلفية'
            : SOUNDSCAPE_LABELS[focusProfile.soundscape]}
        </span>
      </button>
      <button
        type="button"
        aria-expanded={soundMixerOpen}
        aria-label="تخصيص صوت الخلفية"
        title="تخصيص صوت الخلفية"
        onClick={() => setSoundMixerOpen((v) => !v)}
        className="pressable flex items-center justify-center min-h-[36px] w-7 rounded-e-lg border smooth-t"
        style={{
          background: soundscapePlaying ? 'var(--win-soft)' : 'var(--bg-card)',
          borderColor: soundscapePlaying ? 'var(--win-border)' : 'var(--border-subtle)',
          color: soundscapePlaying ? 'var(--win-text)' : 'var(--text-muted)',
        }}
      >
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform ${soundMixerOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {soundMixerOpen ? (
        <div
          role="menu"
          aria-label="مزج صوت الخلفية"
          className="panel-in absolute top-full end-0 mt-2 z-40 w-60 max-w-[calc(100vw-2rem)] rounded-2xl surface-panel p-3.5 shadow-2xl space-y-3 text-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-[var(--text-primary)]">صوت الخلفية</span>
            <span className="text-[var(--text-muted)] tabular-nums">
              {Math.round(soundVolume * 100)}%
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {soundscapeOptions.map((opt) => {
              const selected =
                opt.type === SoundscapeType.OFF
                  ? !soundscapePlaying && focusProfile.soundscape === SoundscapeType.OFF
                  : focusProfile.soundscape === opt.type && soundscapePlaying;
              return (
                <button
                  key={opt.type}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={() => {
                    onSelectSoundscape(opt.type);
                  }}
                  className="pressable min-h-[34px] px-1.5 py-1 rounded-xl border text-xs font-medium smooth-t"
                  style={{
                    background: selected ? 'var(--win-soft)' : 'var(--bg-card)',
                    borderColor: selected ? 'var(--win-border)' : 'var(--border-subtle)',
                    color: selected ? 'var(--win-text)' : 'var(--text-secondary)',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="inline-sound-volume"
              className="block text-xs text-[var(--text-muted)]"
            >
              شدة الصوت
            </label>
            <input
              id="inline-sound-volume"
              type="range"
              min={0.05}
              max={0.85}
              step={0.05}
              value={soundVolume}
              onChange={(e) => onSoundVolumeChange(Number(e.target.value))}
              className="w-full accent-[var(--win)] cursor-pointer"
            />
          </div>
        </div>
      ) : null}
    </div>
  );

  const timerStatus: 'idle' | 'active' | 'paused' = activeSession
    ? activeSession.status === FocusSessionStatus.PAUSED
      ? 'paused'
      : 'active'
    : 'idle';

  const renderBreatherStrip = () => {
    if (breatherSeconds === null) return null;
    return (
      <div
        className="panel-in border-s-2 ps-3.5 py-3 pe-3 rounded-e-2xl space-y-3 text-xs"
        style={{ background: 'var(--win-soft)', borderColor: 'var(--win)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold" style={{ color: 'var(--win-text)' }}>
            <Coffee className="w-4 h-4 shrink-0" />
            <span>استراحة ٥ د. اختر نشاطاً سريعاً:</span>
          </div>
          <button
            type="button"
            onClick={() => setBreatherSeconds(null)}
            className="pressable min-h-[36px] px-3 py-1.5 rounded-xl cta-tonal font-semibold"
          >
            إنهاء الاستراحة
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {focusProfile.dopamineMenu.map((item) => {
            const done = checkedBreakItems.includes(item);
            return (
              <button
                key={item}
                type="button"
                aria-pressed={done}
                onClick={() => {
                  if (!muted) playSoftTick(!done);
                  setCheckedBreakItems((prev) =>
                    prev.includes(item)
                      ? prev.filter((x) => x !== item)
                      : [...prev, item],
                  );
                }}
                className={`pressable min-h-[38px] px-3 py-1.5 rounded-xl border text-xs smooth-t flex items-center gap-1.5 ${
                  done ? 'check-pop' : ''
                }`}
                style={{
                  background: done ? 'var(--win)' : 'var(--bg-input)',
                  borderColor: done ? 'var(--win)' : 'var(--border-subtle)',
                  color: done ? 'var(--win-on)' : 'var(--text-primary)',
                }}
              >
                {done ? <Check className="w-3.5 h-3.5" /> : null}
                <span>{item}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderHyperfocusBanner = () => {
    if (!showHyperfocusCheck || !activeSession) return null;
    return (
      <div
        className="panel-in border-s-2 ps-3.5 py-3 pe-3 rounded-e-2xl space-y-2.5 text-xs"
        style={{ background: 'var(--amber-soft)', borderColor: 'var(--amber)' }}
      >
        <div className="font-semibold leading-relaxed" style={{ color: 'var(--amber-text)' }}>
          {getHyperfocusCheckMessage(
            focusProfile.coachingTone,
            Math.max(1, Math.round(elapsedSeconds / 60)),
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setDismissedHyperfocusSessionId(activeSession.id)}
            className="min-h-[36px] px-3 py-1.5 rounded-xl cta-tonal font-semibold"
          >
            واصل بهدوء
          </button>
          <button
            type="button"
            onClick={() => {
              void onFinishSession(activeSession.id, {
                status: FocusSessionStatus.COMPLETED,
              });
              startBreak();
            }}
            className="min-h-[36px] px-3 py-1.5 rounded-xl border font-bold"
            style={{
              background: 'var(--win-soft)',
              borderColor: 'var(--win-border)',
              color: 'var(--win-text)',
            }}
          >
            استراحة ٥ د
          </button>
          {nowTask ? (
            <button
              type="button"
              onClick={() => {
                setDismissedHyperfocusSessionId(activeSession.id);
                setActiveRescue('savePoint');
                if (!saveNextStep) setSaveNextStep(nowTask.entryStep);
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-xl surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              احفظ نقطة عودة
            </button>
          ) : null}
        </div>
      </div>
    );
  };

  const renderForgottenSessionForm = () => {
    if (!activeSession?.needsDurationConfirm) return null;
    return (
      <form
        onSubmit={handleTrimConfirm}
        className="border-s-2 ps-3.5 py-3 pe-3 rounded-e-2xl space-y-2.5 text-xs"
        style={{ background: 'var(--amber-soft)', borderColor: 'var(--amber)' }}
      >
        <div className="font-semibold leading-relaxed" style={{ color: 'var(--amber-text)' }}>
          الجلسة المفتوحة تعمل منذ أكثر من ٣ ساعات. كم دقيقة ركزت فعلاً؟
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            aria-label="عدد دقائق التركيز الفعلية"
            min={1}
            max={720}
            value={trimMinutesInput}
            onChange={(e) => setTrimMinutesInput(e.target.value)}
            className="w-24 min-h-[38px] surface-input rounded-xl px-3 py-1.5 tabular-nums"
          />
          <span className="text-[var(--text-secondary)]">دقيقة</span>
          <button
            type="submit"
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl cta-primary font-bold"
          >
            تأكيد وحفظ
          </button>
        </div>
      </form>
    );
  };

  const renderTimedFinishedPanel = () => {
    if (!activeSession || !timedFinished) return null;
    return (
      <div
        className="panel-in border-s-2 ps-3.5 py-3 pe-3 rounded-e-2xl space-y-3"
        style={{ background: 'var(--win-soft)', borderColor: 'var(--win)' }}
      >
        <div className="text-xs font-bold leading-relaxed" style={{ color: 'var(--win-text)' }}>
          {getSparkCompleteMessage(focusProfile.coachingTone)}
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            onClick={() => void onExtendSession(activeSession.id, { addSeconds: 900 })}
            className="min-h-[38px] cta-primary px-4 py-2 rounded-xl font-bold"
          >
            واصل +١٥ د
          </button>
          <button
            type="button"
            onClick={() => {
              void onFinishSession(activeSession.id, {
                status: FocusSessionStatus.COMPLETED,
              });
              startBreak();
            }}
            className="min-h-[38px] px-3.5 py-2 rounded-xl border font-bold"
            style={{
              background: 'var(--win-soft)',
              borderColor: 'var(--win-border)',
              color: 'var(--win-text)',
            }}
          >
            استراحة ٥ د
          </button>
          <button
            type="button"
            onClick={() => void onExtendSession(activeSession.id, { switchToOpen: true })}
            className="min-h-[38px] px-3.5 py-2 rounded-xl cta-tonal font-medium"
          >
            وضع مفتوح
          </button>
          <button
            type="button"
            onClick={() =>
              void onFinishSession(activeSession.id, {
                status: FocusSessionStatus.COMPLETED,
              })
            }
            className="min-h-[38px] px-3.5 py-2 rounded-xl surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            حفظ وإنهاء
          </button>
        </div>
      </div>
    );
  };

  const renderDurationPicker = () => (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-expanded={presetsExpanded}
          onClick={() => setPresetsExpanded((v) => !v)}
          className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium border smooth-t flex items-center gap-1.5"
          style={{
            background: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <span>
            المدة: <strong className="text-[var(--text-primary)]">{activePreset.label}</strong>
          </span>
          <span className="text-[var(--text-muted)]">• تغيير</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${
              presetsExpanded ? 'rotate-180' : ''
            }`}
          />
        </button>

        {!presetsExpanded && nextPrayerAnchor && selectedPresetKey !== 'prayer' ? (
          <button
            type="button"
            onClick={() => {
              setNowMs(Date.now());
              setSelectedPresetKey('prayer');
            }}
            className="pressable min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium border smooth-t inline-flex items-center gap-1.5"
            style={{
              background: 'var(--win-soft)',
              borderColor: 'var(--win-border)',
              color: 'var(--win-text)',
            }}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span>
              حتى {nextPrayerAnchor.prayerNameAr} ({formatDurationLabelAr(nextPrayerAnchor.remainingMinutes)})
            </span>
          </button>
        ) : null}
      </div>

      {presetsExpanded ? (
        <div className="panel-in rounded-2xl surface-card p-3 space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((p) => {
              const active = selectedPresetKey === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => {
                    setSelectedPresetKey(p.key);
                    if (p.minutes > 0) {
                      setCustomMinutes(p.minutes);
                      setCustomMinutesDraft(String(p.minutes));
                    }
                    setPresetsExpanded(false);
                  }}
                  className="pressable min-h-[38px] px-3 py-1.5 rounded-xl font-medium border smooth-t"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'var(--bg-input)',
                    borderColor: active ? 'var(--accent-border)' : 'var(--border-subtle)',
                    color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                  }}
                >
                  {p.label}
                </button>
              );
            })}

            {nextPrayerAnchor ? (
              <button
                type="button"
                onClick={() => {
                  setNowMs(Date.now());
                  setSelectedPresetKey('prayer');
                  setPresetsExpanded(false);
                }}
                className="pressable min-h-[38px] px-3 py-1.5 rounded-xl font-semibold border smooth-t inline-flex items-center gap-1.5"
                style={{
                  background:
                    selectedPresetKey === 'prayer' ? 'var(--win)' : 'var(--win-soft)',
                  borderColor:
                    selectedPresetKey === 'prayer' ? 'var(--win)' : 'var(--win-border)',
                  color:
                    selectedPresetKey === 'prayer' ? 'var(--win-on)' : 'var(--win-text)',
                }}
              >
                <Compass className="w-3.5 h-3.5 shrink-0" />
                <span>
                  حتى {nextPrayerAnchor.prayerNameAr} ({formatDurationLabelAr(nextPrayerAnchor.remainingMinutes)})
                </span>
              </button>
            ) : null}
          </div>

          <div className="pt-2.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="custom-focus-minutes"
              className="text-[var(--text-secondary)] font-medium"
            >
              مدة مخصصة (١ إلى ٢٤٠ د):
            </label>
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                aria-label="إنقاص 5 دقائق"
                onClick={() => applyCustomMinutes(customMinutes - 5)}
                className="pressable min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl surface-input text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                id="custom-focus-minutes"
                type="number"
                inputMode="numeric"
                min={MIN_FOCUS_SESSION_MINUTES}
                max={MAX_CUSTOM_FOCUS_MINUTES}
                value={customMinutesDraft}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomMinutesDraft(val);
                  const parsed = Number(val);
                  if (
                    Number.isFinite(parsed) &&
                    parsed >= MIN_FOCUS_SESSION_MINUTES &&
                    parsed <= MAX_CUSTOM_FOCUS_MINUTES
                  ) {
                    setCustomMinutes(Math.round(parsed));
                    setSelectedPresetKey('custom');
                  }
                }}
                onBlur={() => {
                  const parsed = Number(customMinutesDraft);
                  applyCustomMinutes(Number.isFinite(parsed) ? parsed : customMinutes);
                }}
                className="w-20 min-h-[36px] surface-input rounded-xl px-2.5 py-1 text-center font-bold tabular-nums text-[var(--text-primary)]"
              />
              <span className="text-[var(--text-muted)]">د</span>
              <button
                type="button"
                aria-label="زيادة 5 دقائق"
                onClick={() => applyCustomMinutes(customMinutes + 5)}
                className="pressable min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl surface-input text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {nextPrayerAnchor ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <span>
                {nextPrayerAnchor.skippedImminentPrayerNameAr
                  ? `${nextPrayerAnchor.skippedImminentPrayerNameAr} وشيك، تم اختيار ${nextPrayerAnchor.prayerNameAr} (${resolvedPrayerLocation.labelAr}).`
                  : `تنتهي قبل أذان ${nextPrayerAnchor.prayerNameAr} بـ ${nextPrayerAnchor.bufferMinutes} د (${resolvedPrayerLocation.labelAr}).`}
              </span>
              {onOpenPrayerSettings ? (
                <button
                  type="button"
                  onClick={() => {
                    setPresetsExpanded(false);
                    onOpenPrayerSettings();
                  }}
                  className="font-semibold hover:underline"
                  style={{ color: 'var(--win-text)' }}
                >
                  {resolvedPrayerLocation.isInferred ? 'تحديد مدينتك' : 'تعديل المواقيت'}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {!presetsExpanded && selectedPresetKey === 'prayer' && nextPrayerAnchor ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
          <span>
            {nextPrayerAnchor.skippedImminentPrayerNameAr
              ? `${nextPrayerAnchor.skippedImminentPrayerNameAr} وشيك، تم اختيار ${nextPrayerAnchor.prayerNameAr}.`
              : `مثبّتة على وقت ${nextPrayerAnchor.anchorLabel} قبل الأذان بـ ${nextPrayerAnchor.bufferMinutes} د (${resolvedPrayerLocation.labelAr}).`}
          </span>
          {onOpenPrayerSettings ? (
            <button
              type="button"
              onClick={onOpenPrayerSettings}
              className="font-semibold hover:underline"
              style={{ color: 'var(--win-text)' }}
            >
              تعديل
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  const mobileNotifPromptBanner =
    showMobileNotifPrompt && activeSession ? (
      <div className="rounded-xl bg-[var(--bg-card)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-[var(--text-secondary)]">
          أظهر تقدم الجلسة وأزرار التحكم في مركز إشعارات الجوال؟
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={async () => {
              const granted = await requestBrowserNotificationPermission();
              setShowMobileNotifPrompt(false);
              if (granted && onEnableNotifications) {
                await onEnableNotifications();
              }
            }}
            className="font-bold hover:underline"
            style={{ color: 'var(--accent-text)' }}
          >
            تفعيل
          </button>
          <button
            type="button"
            onClick={() => {
              setNotifPromptDismissed(true);
              setShowMobileNotifPrompt(false);
            }}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            لاحقاً
          </button>
        </div>
      </div>
    ) : null;

  // Calm Empty / Free Session Stage when no NowTask
  if (!nowTask) {
    return (
      <section
        className={`relative surface-monolith ${focusDimmed ? 'surface-monolith-active' : ''} ${
          celebratingWin ? 'celebrate-glow' : ''
        } rounded-2xl sm:rounded-3xl p-5 sm:p-8 space-y-5 smooth-t`}
      >
        <WinSparkBurst active={celebratingWin} />
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-bold">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                activeSession?.status === FocusSessionStatus.ACTIVE
                  ? 'animate-pulse motion-reduce:animate-none'
                  : ''
              }`}
              style={{
                background:
                  activeSession?.status === FocusSessionStatus.PAUSED
                    ? 'var(--text-muted)'
                    : activeSession
                      ? 'var(--accent)'
                      : 'var(--win)',
              }}
            />
            <span
              style={{
                color:
                  activeSession?.status === FocusSessionStatus.PAUSED
                    ? 'var(--text-muted)'
                    : activeSession
                      ? 'var(--accent-text)'
                      : 'var(--text-secondary)',
              }}
            >
              {activeSession
                ? activeSession.status === FocusSessionStatus.PAUSED
                  ? 'جلسة حرة متوقفة'
                  : 'جلسة تركيز حرة'
                : 'الذهن صافٍ الآن'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {soundControlButton}
            {!tunnelMode ? (
              <button
                type="button"
                onClick={onToggleTunnelMode}
                title="وضع النفق: إخفاء باقي المساحة (T)"
                className="pressable flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium border smooth-t"
                style={{
                  background: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                <Maximize2 className="w-4 h-4" />
                <span className="hidden sm:inline">وضع النفق</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-pressed={muted}
              title={muted ? 'تفعيل صوت انتهاء المؤقت' : 'كتم صوت انتهاء المؤقت'}
              aria-label={muted ? 'تفعيل صوت انتهاء المؤقت' : 'كتم صوت انتهاء المؤقت'}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] smooth-t"
            >
              {muted ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <h1 className="font-ruqaa text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            {activeSession ? 'جلسة تركيز حرة قيد التقدم' : 'لا توجد مهمة نشطة حالياً'}
          </h1>
          <p className="text-sm text-[var(--text-muted)] leading-relaxed">
            {getEmptyNowCopy(focusProfile.coachingTone)}
          </p>
        </div>

        {latestWorkspaceSavePoint ? (
          <div
            className="text-xs text-[var(--text-secondary)] border-s-2 ps-3 py-1 space-y-0.5"
            style={{ borderColor: 'var(--win)' }}
          >
            <div className="font-semibold flex items-center gap-1.5" style={{ color: 'var(--win-text)' }}>
              <Bookmark className="w-3.5 h-3.5 shrink-0" />
              <span>آخر نقطة عودة محفوظة ({latestWorkspaceSavePoint.taskTitle})</span>
            </div>
            <p className="text-[var(--text-secondary)]">
              {latestWorkspaceSavePoint.recapText}. الخطوة القادمة:{' '}
              {latestWorkspaceSavePoint.nextTwoMinStep}
            </p>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className={focusProfile.timerStyle === 'BAR' ? 'w-full' : ''}>
            <VisualTimer
              style={focusProfile.timerStyle}
              displaySeconds={displaySeconds}
              progressRatio={progressRatio}
              isBreak={breatherSeconds !== null}
              isCountUp={activeSession?.mode === FocusSessionMode.OPEN}
              status={timerStatus}
              label={activeSessionLabel}
              canDecrease={remainingSeconds > 60}
              isAnchored={hasTargetEndAt}
              disabled={busyAction === 'start'}
              onTogglePlayPause={
                breatherSeconds !== null || timedFinished
                  ? undefined
                  : !activeSession
                    ? () => void handleStartPreset(true)
                    : activeSession.status === FocusSessionStatus.ACTIVE
                      ? () => void onPauseSession(activeSession.id)
                      : () => void onResumeSession(activeSession.id)
              }
              onQuickExtend={
                activeSession && !timedFinished
                  ? (seconds) =>
                      void onExtendSession(activeSession.id, { addSeconds: seconds })
                  : undefined
              }
            />
          </div>
        </div>

        {renderHyperfocusBanner()}
        {renderForgottenSessionForm()}

        {breatherSeconds !== null ? (
          renderBreatherStrip()
        ) : !activeSession ? (
          <div className="space-y-3">
            {renderDurationPicker()}
            <button
              type="button"
              disabled={busyAction === 'start'}
              onClick={() => void handleStartPreset(true)}
              className="pressable w-full min-h-[46px] cta-primary py-3 px-6 rounded-2xl text-sm font-bold smooth-t flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4" />
              <span>ابدأ جلسة تركيز حرة ({activePreset.label})</span>
            </button>
          </div>
        ) : timedFinished ? (
          renderTimedFinishedPanel()
        ) : (
          <div className="flex flex-wrap gap-2">
            {activeSession.status === FocusSessionStatus.ACTIVE ? (
              <button
                type="button"
                onClick={() => void onPauseSession(activeSession.id)}
                className="flex-1 min-w-[170px] min-h-[46px] py-3 px-4 rounded-2xl cta-tonal text-sm font-bold smooth-t flex items-center justify-center gap-2"
              >
                <Pause className="w-4 h-4" />
                <span>إيقاف مؤقت</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void onResumeSession(activeSession.id)}
                className="flex-1 min-w-[170px] min-h-[46px] cta-primary py-3 px-4 rounded-2xl text-sm font-bold smooth-t flex items-center justify-center gap-2"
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
              className="min-h-[46px] py-3 px-5 rounded-2xl surface-card hover:border-[var(--border-strong)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] smooth-t flex items-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>حفظ وإنهاء</span>
            </button>
          </div>
        )}
        {mobileNotifPromptBanner}
      </section>
    );
  }

  const isTempNowTask = isTempId(nowTask.id);

  const wrapUpSteps = nowTask.wrapUpSteps ?? [];
  const completedWrapUpCount = wrapUpSteps.filter((s) => s.isDone).length;
  const allWrapUpDone = wrapUpSteps.length === 3 && completedWrapUpCount === 3;
  const nowCheckpoint = upcomingCheckpoints.find(
    (c) => c.kind === 'TASK' && c.id === nowTask.id,
  );
  const otherCheckpoints = upcomingCheckpoints
    .filter((c) => !(c.kind === 'TASK' && c.id === nowTask.id))
    .slice(0, 2);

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
    setActiveRescue(nextOpen ? 'close10' : null);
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
      setActiveRescue(null);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <section
      className={`relative surface-monolith ${focusDimmed ? 'surface-monolith-active' : ''} ${
        celebratingWin ? 'celebrate-glow' : ''
      } rounded-2xl sm:rounded-3xl p-4 sm:p-8 space-y-4 sm:space-y-5 smooth-t`}
    >
      <WinSparkBurst active={celebratingWin} />
      {/* Proactive Inline 48h Deadline Checkpoint Banner (replaces dead Checkpoints tab) */}
      {otherCheckpoints.length > 0 && !tunnelMode ? (
        <div
          className="rounded-2xl p-3 border flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ background: 'var(--amber-soft)', borderColor: 'var(--amber-border)' }}
        >
          <div className="space-y-0.5 min-w-0">
            <div className="font-bold" style={{ color: 'var(--amber-text)' }}>
              موعد يقترب خلال {otherCheckpoints[0].hoursRemaining} ساعة:
            </div>
            <div className="text-[var(--text-primary)] truncate">
              {otherCheckpoints[0].title}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {otherCheckpoints[0].kind === 'TASK' ? (
              <button
                type="button"
                onClick={() => void onPullCheckpointTask(otherCheckpoints[0].id)}
                className="px-2.5 py-1 rounded-lg surface-input font-semibold"
              >
                ابدأها الآن
              </button>
            ) : null}
            <button
              type="button"
              title="إضافة للتقويم (.ics)"
              onClick={() =>
                downloadDeadlineIcs({
                  title: otherCheckpoints[0].title,
                  dueAtIso: otherCheckpoints[0].dueAt,
                })
              }
              className="px-2 py-1 rounded-lg surface-input flex items-center gap-1"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>تقويم</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Top Status & Controls Row (distilled to <=3 calm metadata items) */}
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 shrink-0">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                activeSession?.status === FocusSessionStatus.ACTIVE
                  ? 'animate-pulse motion-reduce:animate-none'
                  : ''
              }`}
              style={{
                background:
                  activeSession?.status === FocusSessionStatus.PAUSED
                    ? 'var(--text-muted)'
                    : 'var(--accent)',
              }}
            />
            <span
              className="text-xs font-bold tracking-wide"
              style={{
                color:
                  activeSession?.status === FocusSessionStatus.PAUSED
                    ? 'var(--text-muted)'
                    : 'var(--accent-text)',
              }}
            >
              {activeSession
                ? activeSession.status === FocusSessionStatus.PAUSED
                  ? 'متوقفة مؤقتاً'
                  : 'جلسة نشطة'
                : 'الآن فقط'}
            </span>
          </span>
          <span className="text-xs text-[var(--text-muted)] truncate max-w-[260px] sm:max-w-[340px]">
            {nowTask.estimatedMinutes} د • {ENERGY_COST_LABEL[nowTask.energyCost]}
            {nowTask.goalTitle ? ` • ${nowTask.goalTitle}` : ''}
            {nowTask.isRecurring ? ' • يومي' : ''}
          </span>
          {nowCheckpoint ? (
            <button
              type="button"
              onClick={() =>
                downloadDeadlineIcs({
                  title: nowTask.title,
                  dueAtIso: nowCheckpoint.dueAt,
                })
              }
              title="حفظ الموعد في التقويم (.ics)"
              className="text-xs px-2.5 py-1 rounded-full flex items-center gap-1 shrink-0"
              style={{ background: 'var(--amber-soft)', color: 'var(--amber-text)' }}
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>خلال {nowCheckpoint.hoursRemaining} س</span>
            </button>
          ) : isCurrentlyPeakWindow ? (
            <span
              className="text-xs px-2.5 py-1 rounded-full shrink-0"
              style={{ background: 'var(--win-soft)', color: 'var(--win-text)' }}
            >
              ✦ وقت ذروتك
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          {soundControlButton}
          {!tunnelMode ? (
            <button
              type="button"
              onClick={onToggleTunnelMode}
              title="وضع النفق: إخفاء ما عدا هذه المهمة (T)"
              className="pressable flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium border smooth-t"
              style={{
                background: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-muted)',
              }}
            >
              <Maximize2 className="w-4 h-4" />
              <span className="hidden sm:inline">وضع النفق</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-pressed={muted}
            title={muted ? 'تفعيل صوت انتهاء المؤقت' : 'كتم صوت انتهاء المؤقت'}
            aria-label={muted ? 'تفعيل صوت انتهاء المؤقت' : 'كتم صوت انتهاء المؤقت'}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] smooth-t"
          >
            {muted ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
          </button>
          <ItemActionsMenu
            ariaLabel="خيارات المهمة"
            disabled={isTempId(nowTask.id)}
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
                setEditEnergyCost(nowTask.energyCost);
                setEditGoalId(nowTask.goalId ?? '');
                setEditDueAt(toLocalDateTimeInput(nowTask.dueAt));
                setEditing(true);
              }
            }}
            onDelete={() => {
              setEditing(false);
              setConfirmDelete((v) => !v);
            }}
          />
        </div>
      </div>

      {/* Inline Safe Delete Bar */}
      {confirmDelete ? (
        <div
          role="alert"
          className="rounded-2xl p-3.5 surface-danger flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <span className="font-medium">حذف هذه المهمة نهائياً؟</span>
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
              className="min-h-[36px] px-3.5 py-1.5 rounded-xl cta-danger font-semibold disabled:opacity-50 smooth-t"
            >
              {busyAction === 'delete' ? 'جاري الحذف...' : 'نعم، احذف'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="min-h-[36px] px-3 py-1.5 rounded-xl surface-card text-[var(--text-secondary)]"
            >
              إلغاء
            </button>
          </div>
        </div>
      ) : null}

      {/* Full Inline Task Edit Form or Display */}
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
                energyCost: editEnergyCost,
                goalId: editGoalId ? editGoalId : null,
                dueAt: editDueAt ? new Date(editDueAt).toISOString() : null,
              });
              setEditing(false);
            } finally {
              setBusyAction(null);
            }
          }}
          className="rounded-2xl p-4 surface-card space-y-3"
        >
          <div className="space-y-1">
            <label htmlFor="now-edit-title" className="block text-xs text-[var(--text-muted)]">عنوان المهمة</label>
            <input
              id="now-edit-title"
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full surface-input rounded-xl px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="now-edit-entry-step" className="block text-xs text-[var(--text-muted)]">خطوة البداية (دقيقتان)</label>
            <input
              id="now-edit-entry-step"
              type="text"
              value={editEntryStep}
              onChange={(e) => setEditEntryStep(e.target.value)}
              className="w-full surface-input rounded-xl px-3 py-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div className="space-y-1">
              <label htmlFor="now-edit-minutes" className="block text-xs text-[var(--text-muted)]">المدة (د)</label>
              <input
                id="now-edit-minutes"
                type="number"
                min={1}
                max={240}
                value={editMinutes}
                onChange={(e) => setEditMinutes(e.target.value)}
                className="w-full surface-input rounded-xl px-2.5 py-1.5 text-xs tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="now-edit-energy" className="block text-xs text-[var(--text-muted)]">مستوى الطاقة</label>
              <select
                id="now-edit-energy"
                value={editEnergyCost}
                onChange={(e) => setEditEnergyCost(e.target.value as TaskEnergyCost)}
                className="w-full surface-input rounded-xl px-2.5 py-1.5 text-xs"
              >
                <option value={TaskEnergyCost.LOW}>خفيفة</option>
                <option value={TaskEnergyCost.MEDIUM}>متوسطة</option>
                <option value={TaskEnergyCost.HIGH}>عميقة</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="now-edit-goal" className="block text-xs text-[var(--text-muted)]">الهدف المرتبط</label>
              <select
                id="now-edit-goal"
                value={editGoalId}
                onChange={(e) => setEditGoalId(e.target.value)}
                className="w-full surface-input rounded-xl px-2.5 py-1.5 text-xs"
              >
                <option value="">بدون هدف</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <label htmlFor="now-edit-due-at" className="text-[var(--text-muted)]">الموعد النهائي:</label>
              <input
                id="now-edit-due-at"
                type="datetime-local"
                value={editDueAt}
                onChange={(e) => setEditDueAt(e.target.value)}
                className="surface-input rounded-xl px-2.5 py-1 text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="min-h-[36px] px-3 py-1.5 rounded-xl surface-card text-xs text-[var(--text-secondary)]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={busyAction === 'edit' || !editTitle.trim() || !editEntryStep.trim()}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl cta-primary text-xs font-semibold disabled:opacity-50"
              >
                {busyAction === 'edit' ? 'جاري الحفظ...' : 'حفظ'}
              </button>
            </div>
          </div>
        </form>
      ) : (
        <>
          <h1 className="font-cairo text-2xl sm:text-[30px] font-bold leading-snug tracking-tight text-[var(--text-primary)]">
            {nowTask.title}
          </h1>

          {!activeSession ? (
            <div
              className="flex flex-wrap items-center justify-between gap-2 text-xs"
              style={{
                color:
                  focusProfile.currentEnergy === 'HEAVY'
                    ? 'var(--win-text)'
                    : 'var(--text-secondary)',
              }}
            >
              <span>
                {getEnergyGuidance(
                  focusProfile.coachingTone,
                  focusProfile.currentEnergy,
                )}
              </span>
              {hasEasierCandidate ? (
                <button
                  type="button"
                  disabled={busyAction === 'easier'}
                  onClick={async () => {
                    setBusyAction('easier');
                    try {
                      await onPickEasierTask();
                    } finally {
                      setBusyAction(null);
                    }
                  }}
                  className="min-h-[36px] px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-card)] font-semibold flex items-center gap-1.5 text-[var(--text-primary)] shrink-0 smooth-t"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  <span>{busyAction === 'easier' ? 'جاري التبديل...' : 'بدّل لمهمة أخف'}</span>
                </button>
              ) : null}
            </div>
          ) : null}

          {/* Task-Specific Save Point Resume Hint */}
          {nowTask.latestSavePoint ? (
            <div
              className="text-xs text-[var(--text-secondary)] border-s-2 ps-3 py-1 space-y-0.5"
              style={{ borderColor: 'var(--win)' }}
            >
              <div>
                <span className="font-semibold me-1" style={{ color: 'var(--win-text)' }}>
                  توقفك السابق:
                </span>
                <span>{nowTask.latestSavePoint.recapText}</span>
              </div>
              <div className="text-[var(--text-primary)]">
                الخطوة: {nowTask.latestSavePoint.nextTwoMinStep}
              </div>
            </div>
          ) : null}

          {/* Linked Memory Notes Context Strip */}
          {nowTask.linkedNotes && nowTask.linkedNotes.length > 0 ? (
            <div
              className="border-s-2 ps-3 py-1 space-y-1.5 text-xs"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <div className="text-xs font-bold text-[var(--text-muted)]">
                سياق محفوظ من خزنة الذاكرة ({nowTask.linkedNotes.length}):
              </div>
              <div className="space-y-1">
                {nowTask.linkedNotes.slice(0, 3).map((note) => (
                  <div
                    key={note.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-[var(--text-secondary)]"
                  >
                    <span className="truncate">
                      • {note.title}
                      {note.body ? `: ${note.body}` : ''}
                    </span>
                    {note.url ? (
                      <a
                        href={note.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs hover:underline shrink-0"
                        style={{ color: 'var(--win-text)' }}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>فتح الرابط</span>
                      </a>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* Hairline Divider + 2-Min Entry Step + Immediate 1-tap Shrink */}
          <div className="pt-3.5 sm:pt-4 border-t border-[var(--border-subtle)] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: 'var(--accent-text)' }}>
                <Sparkles className="w-3.5 h-3.5" />
                <span>خطوة البداية (دقيقتان فقط)</span>
              </div>
              <button
                type="button"
                disabled={busyAction === 'stuck' || isTempNowTask}
                onClick={handleStuckClick}
                className="min-h-[36px] text-xs px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium smooth-t disabled:opacity-50"
              >
                {busyAction === 'stuck' ? 'جاري التصغير...' : 'صغّر الخطوة'}
              </button>
            </div>
            <p className="text-[15px] sm:text-lg font-medium leading-snug sm:leading-relaxed text-[var(--text-primary)]">
              {nowTask.entryStep}
            </p>
          </div>
        </>
      )}

      {/* Salient Visual Timer */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className={focusProfile.timerStyle === 'BAR' ? 'w-full' : ''}>
          <VisualTimer
            style={focusProfile.timerStyle}
            displaySeconds={displaySeconds}
            progressRatio={progressRatio}
            isBreak={breatherSeconds !== null}
            isCountUp={activeSession?.mode === FocusSessionMode.OPEN}
            status={timerStatus}
            label={activeSessionLabel}
            canDecrease={remainingSeconds > 60}
            isAnchored={hasTargetEndAt}
            disabled={busyAction === 'start' || (!activeSession && isTempNowTask)}
            onTogglePlayPause={
              breatherSeconds !== null || timedFinished
                ? undefined
                : !activeSession
                  ? () => void handleStartPreset(false)
                  : activeSession.status === FocusSessionStatus.ACTIVE
                    ? () => void onPauseSession(activeSession.id)
                    : () => void onResumeSession(activeSession.id)
            }
            onQuickExtend={
              activeSession && !timedFinished
                ? (seconds) =>
                    void onExtendSession(activeSession.id, { addSeconds: seconds })
                : undefined
            }
          />
        </div>
      </div>

      {/* Soft Hyperfocus Check-In */}
      {renderHyperfocusBanner()}

      {/* Forgotten Open Session Confirmation (>3h) */}
      {renderForgottenSessionForm()}

      {/* Focus Session Controls */}
      <div className="space-y-3">
        {breatherSeconds !== null ? (
          renderBreatherStrip()
        ) : !activeSession ? (
          <div className="space-y-2.5">
            {renderDurationPicker()}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busyAction === 'start' || isTempNowTask}
                onClick={() => void handleStartPreset(false)}
                className="pressable flex-1 min-w-[200px] cta-primary py-3.5 px-6 rounded-2xl text-sm sm:text-base font-bold smooth-t flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Play className="w-4 h-4" />
                <span>
                  {activePreset.key === 'spark'
                    ? 'ابدأ الدقيقتين الآن'
                    : `ابدأ جلسة تركيز (${activePreset.label})`}
                </span>
              </button>
              <button
                type="button"
                disabled={isTempId(nowTask.id)}
                onClick={() => void onCompleteTask(nowTask.id)}
                className="pressable px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-bold border smooth-t flex items-center gap-1.5 disabled:opacity-40"
                style={{
                  background: 'var(--win-soft)',
                  borderColor: 'var(--win-border)',
                  color: 'var(--win-text)',
                }}
              >
                <Check className="w-4 h-4" />
                <span>أنجزتها ✓</span>
              </button>
            </div>
          </div>
        ) : timedFinished ? (
          renderTimedFinishedPanel()
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {activeSession.status === FocusSessionStatus.ACTIVE ? (
              <button
                type="button"
                onClick={() => void onPauseSession(activeSession.id)}
                className="flex-1 min-w-[170px] min-h-[46px] py-3 px-5 rounded-2xl cta-tonal text-sm font-bold smooth-t flex items-center justify-center gap-2"
              >
                <Pause className="w-4 h-4" />
                <span>إيقاف مؤقت</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void onResumeSession(activeSession.id)}
                className="flex-1 min-w-[170px] min-h-[46px] cta-primary py-3 px-5 rounded-2xl text-sm font-bold smooth-t flex items-center justify-center gap-2"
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
              className="min-h-[46px] py-3 px-4 rounded-2xl surface-card hover:border-[var(--border-strong)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] smooth-t flex items-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>حفظ الدقائق</span>
            </button>

            <button
              type="button"
              disabled={isTempId(nowTask.id)}
              onClick={() => void onCompleteTask(nowTask.id)}
              className="min-h-[46px] py-3 px-4 rounded-2xl text-xs font-bold border smooth-t flex items-center gap-1.5 disabled:opacity-40"
              style={{
                background: 'var(--win-soft)',
                borderColor: 'var(--win-border)',
                color: 'var(--win-text)',
              }}
            >
              <Check className="w-3.5 h-3.5" />
              <span>أنجزتها</span>
            </button>
          </div>
        )}

        {mobileNotifPromptBanner}

        {/* Quiet Rescue Strip */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5 text-xs">
          <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              disabled={busyAction === 'stuck'}
              aria-expanded={frictionOpen}
              onClick={() => {
                setActiveRescue((prev) => (prev === 'friction' ? null : 'friction'));
                setBreatheSeconds(null);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-xl smooth-t disabled:opacity-50"
              style={{
                background: frictionOpen ? 'var(--accent-soft)' : 'transparent',
                color: frictionOpen ? 'var(--accent-text)' : 'var(--text-secondary)',
              }}
            >
              عالق؟
            </button>
            <span className="text-[var(--text-muted)] opacity-40">•</span>
            <button
              type="button"
              aria-expanded={driftedOpen}
              onClick={() => {
                setActiveRescue((prev) => (prev === 'drifted' ? null : 'drifted'));
                setBreatheSeconds(null);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-xl smooth-t"
              style={{
                background: driftedOpen ? 'var(--amber-soft)' : 'transparent',
                color: driftedOpen ? 'var(--amber-text)' : 'var(--text-secondary)',
              }}
            >
              تشتّت
            </button>
            <span className="text-[var(--text-muted)] opacity-40">•</span>
            <button
              type="button"
              aria-expanded={savePointOpen}
              onClick={() => {
                setActiveRescue((prev) => {
                  const next = prev === 'savePoint' ? null : 'savePoint';
                  if (next === 'savePoint' && !saveNextStep) {
                    setSaveNextStep(nowTask.entryStep);
                  }
                  return next;
                });
                setBreatheSeconds(null);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-xl smooth-t flex items-center gap-1"
              style={{
                background: savePointOpen ? 'var(--win-soft)' : 'transparent',
                color: savePointOpen ? 'var(--win-text)' : 'var(--text-secondary)',
              }}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>نقطة عودة</span>
            </button>
          </div>

          <button
            type="button"
            disabled={isTempNowTask}
            aria-expanded={close10Open}
            onClick={handleClose10Click}
            className="min-h-[40px] px-3 py-1.5 rounded-xl font-semibold smooth-t disabled:opacity-40"
            style={{
              background: close10Open ? 'var(--accent-soft)' : 'transparent',
              color: 'var(--accent-text)',
            }}
          >
            {busyAction === 'close10' ? 'جاري التجهيز...' : 'إقفال آخر ١٠٪ ▾'}
          </button>
        </div>
      </div>

      {/* 3-Choice Inline Friction Check */}
      {frictionOpen ? (
        <div className="panel-in pt-4 border-t border-[var(--border-subtle)] space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[var(--text-secondary)] font-semibold">
              ما الذي يوقفك الآن؟
            </div>
            <button
              type="button"
              aria-label="إغلاق"
              onClick={() => {
                setActiveRescue(null);
                setBreatheSeconds(null);
              }}
              className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] smooth-t"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              disabled={busyAction === 'stuck' || isTempNowTask}
              onClick={async () => {
                await handleStuckClick();
              }}
              className="min-h-[44px] rounded-xl p-3 text-start surface-card hover:border-[var(--accent-border)] space-y-1 smooth-t disabled:opacity-50"
            >
              <div className="font-bold text-[var(--text-primary)]">المهمة كبيرة / يصعب البدء</div>
              <div className="text-xs text-[var(--text-muted)]">تصغير خطوة البداية الآن</div>
            </button>

            <button
              type="button"
              onClick={() => setBreatheSeconds(10)}
              className="min-h-[44px] rounded-xl p-3 text-start surface-card hover:border-[var(--accent-border)] space-y-1 smooth-t"
            >
              <div className="font-bold text-[var(--text-primary)]">مشتّت / رغبة هروب</div>
              <div className="text-xs text-[var(--text-muted)]">وقفة ١٠ ثوانٍ لكسر الاندفاع</div>
            </button>

            <button
              type="button"
              onClick={() => {
                setBreatheSeconds(null);
                setActiveRescue('savePoint');
                if (!saveNextStep) setSaveNextStep(nowTask.entryStep);
              }}
              className="min-h-[44px] rounded-xl p-3 text-start surface-card hover:border-[var(--accent-border)] space-y-1 smooth-t"
            >
              <div className="font-bold text-[var(--text-primary)]">طاقتي منخفضة</div>
              <div className="text-xs text-[var(--text-muted)]">احفظ نقطة عودة وارتَح</div>
            </button>
          </div>

          {breatheSeconds !== null ? (
            <BreathingOrb
              secondsLeft={breatheSeconds}
              onRestart={() => setBreatheSeconds(10)}
              onParkDistraction={() => {
                setBreatheSeconds(null);
                setActiveRescue('drifted');
              }}
              onStartSpark={() => void handleStartSparkDirect()}
              disableSpark={isTempNowTask}
            />
          ) : !activeSession ? (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={isTempNowTask}
                onClick={() => void handleStartSparkDirect()}
                className="min-h-[36px] px-3 py-1.5 rounded-xl font-semibold disabled:opacity-50"
                style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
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
              setActiveRescue(null);
            } finally {
              setBusyAction(null);
            }
          }}
          className="panel-in pt-4 border-t border-[var(--border-subtle)]"
        >
          <div
            className="border-s-2 ps-3.5 py-1 space-y-2.5 text-xs"
            style={{ borderColor: 'var(--win)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="font-semibold" style={{ color: 'var(--win-text)' }}>
                حفظ نقطة عودة للرجوع سريعاً لاحقاً:
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setActiveRescue(null)}
                className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] smooth-t"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <input
              type="text"
              aria-label="أين وصلت بالضبط"
              value={saveRecap}
              onChange={(e) => setSaveRecap(e.target.value)}
              placeholder="أين وصلت بالضبط؟"
              className="w-full min-h-[38px] surface-input rounded-xl px-3 py-2 text-xs"
            />
            <div className="flex items-center gap-2">
              <input
                type="text"
                aria-label="أول خطوة دقيقتين عند العودة"
                value={saveNextStep}
                onChange={(e) => setSaveNextStep(e.target.value)}
                placeholder="أول خطوة دقيقتين عند العودة..."
                className="flex-1 min-h-[38px] surface-input rounded-xl px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={busyAction === 'savePoint' || isTempNowTask}
                className="min-h-[38px] px-4 py-2 rounded-xl font-bold shrink-0 disabled:opacity-50"
                style={{ background: 'var(--win)', color: 'var(--win-on)' }}
              >
                {busyAction === 'savePoint' ? '...' : 'حفظ'}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {/* Inline 1-line Distraction Capture on Drifted */}
      {driftedOpen ? (
        <form
          onSubmit={handleDriftedSubmit}
          className="panel-in pt-4 border-t border-[var(--border-subtle)]"
        >
          <div
            className="border-s-2 ps-3.5 py-1 space-y-2 text-xs"
            style={{ borderColor: 'var(--amber)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold" style={{ color: 'var(--amber-text)' }}>
                اركن التشتيت وارجع بهدوء:
              </span>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setActiveRescue(null)}
                className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] smooth-t"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                autoFocus
                type="text"
                aria-label="ما الذي شد انتباهك"
                value={distractionText}
                onChange={(e) => setDistractionText(e.target.value)}
                placeholder="ما الذي شد انتباهك؟ (اتركه فارغاً واضغط Enter للرجوع فقط)"
                className="flex-1 min-h-[38px] surface-input rounded-xl px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={busyAction === 'drifted'}
                className="min-h-[38px] px-3.5 py-2 rounded-xl cta-tonal text-xs font-semibold shrink-0 disabled:opacity-50"
              >
                اركن وارجع
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {/* Progressive Disclosure: Close 10% (3 Rapid Checkboxes) */}
      {close10Open ? (
        <div className="panel-in pt-4 border-t border-[var(--border-subtle)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
              <span>٣ خطوات سريعة لإقفال المهمة</span>
              {wrapUpSteps.length > 0 ? (
                <span
                  className="text-xs font-bold tabular-nums px-2 py-0.5 rounded-full"
                  style={{
                    background: allWrapUpDone ? 'var(--win-soft)' : 'var(--bg-card)',
                    color: allWrapUpDone ? 'var(--win-text)' : 'var(--text-muted)',
                  }}
                >
                  {completedWrapUpCount}/{wrapUpSteps.length}
                </span>
              ) : null}
            </div>
            <button
              type="button"
              aria-label="إغلاق"
              onClick={() => setActiveRescue(null)}
              className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] smooth-t"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {wrapUpSteps.length > 0 ? (
            <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
              {wrapUpSteps.map((step) => (
                <div
                  key={step.id}
                  className="h-1.5 rounded-full smooth-t"
                  style={{
                    background: step.isDone ? 'var(--win)' : 'var(--border-subtle)',
                  }}
                />
              ))}
            </div>
          ) : null}
          {busyAction === 'close10' && wrapUpSteps.length === 0 ? (
            <div className="py-3 text-xs text-[var(--text-muted)]">
              جاري تجهيز ٣ خطوات سريعة لإقفال المهمة...
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {wrapUpSteps.map((step) => (
                <button
                  key={step.id}
                  type="button"
                  role="checkbox"
                  aria-checked={step.isDone}
                  onClick={() => {
                    if (!muted) playSoftTick(!step.isDone);
                    void onToggleMicroStep(nowTask.id, step.id, !step.isDone);
                  }}
                  className="pressable w-full min-h-[44px] flex items-center gap-3 p-2.5 rounded-xl hover:bg-[var(--bg-card)] text-start smooth-t"
                >
                  <span
                    className={`w-5 h-5 rounded-md flex items-center justify-center border smooth-t text-xs font-bold shrink-0 ${
                      step.isDone ? 'check-pop' : ''
                    }`}
                    style={{
                      background: step.isDone ? 'var(--win)' : 'transparent',
                      borderColor: step.isDone ? 'var(--win)' : 'var(--border-strong)',
                      color: step.isDone ? 'var(--win-on)' : 'inherit',
                    }}
                  >
                    {step.isDone ? (
                      <svg
                        viewBox="0 0 16 16"
                        className="w-3.5 h-3.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M3.5 8.5L6.7 11.5L12.5 4.8" className="check-draw" />
                      </svg>
                    ) : null}
                  </span>
                  <span
                    className={`text-sm smooth-t ${
                      step.isDone
                        ? 'line-through text-[var(--text-muted)]'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {step.label}
                  </span>
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => onCompleteTask(nowTask.id)}
            className={`pressable w-full min-h-[42px] py-2.5 rounded-xl text-xs font-bold border smooth-t ${
              allWrapUpDone ? 'check-pop' : ''
            }`}
            style={{
              background: allWrapUpDone ? 'var(--win)' : 'var(--win-soft)',
              borderColor: allWrapUpDone ? 'var(--win)' : 'var(--win-border)',
              color: allWrapUpDone ? 'var(--win-on)' : 'var(--win-text)',
            }}
          >
            {allWrapUpDone
              ? '✓ اكتملت الخطوات، انتقل للتالية'
              : '✓ إنهاء المهمة'}
          </button>
        </div>
      ) : null}
    </section>
  );
}
