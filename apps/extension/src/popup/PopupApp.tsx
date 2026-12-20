import {
  CoachingTone,
  CockpitBoardDto,
  EnergyState,
  FocusSessionDto,
  FocusSessionMode,
  FocusSessionStatus,
  FocusStatsDto,
  MemoryNoteKind,
  SensoryTheme,
  SoundscapeType,
  TaskBucket,
  TaskDto,
  UnifiedSearchResultDto,
} from '@adhd-sec-brain/shared';
import {
  ArrowRightLeft,
  Battery,
  BatteryCharging,
  BookmarkPlus,
  Check,
  CheckCircle2,
  ExternalLink,
  Flame,
  LogOut,
  Pause,
  Play,
  Search,
  Settings,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExtApiError, extApi } from '../shared/api';
import {
  AudioPlaybackState,
  getFocusAudioState,
  playFocusEndChime,
  setFocusAudioVolume,
  startFocusAudio,
  stopFocusAudio,
} from '../shared/audio-bridge';
import { SOUNDSCAPE_CYCLE, SOUNDSCAPE_LABELS } from '../shared/soundscape';
import {
  clearAuthToken,
  ExtensionConfig,
  getExtConfig,
  saveExtConfig,
} from '../shared/storage';

type CaptureMode = 'ai_dump' | 'quick_task' | 'memory_note';
type PopupTab = 'now' | 'today' | 'vault';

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

const PRESETS: Array<{
  key: string;
  label: string;
  mode: FocusSessionMode;
  seconds?: number;
}> = [
  { key: 'spark', label: '٢ د شرارة', mode: FocusSessionMode.SPARK, seconds: 120 },
  { key: '15m', label: '١٥ د', mode: FocusSessionMode.TIMED, seconds: 900 },
  { key: '25m', label: '٢٥ د', mode: FocusSessionMode.TIMED, seconds: 1500 },
  { key: 'open', label: 'مفتوح', mode: FocusSessionMode.OPEN },
];

function applyPopupTheme(theme: SensoryTheme): void {
  document.documentElement.dataset.theme = theme.toLowerCase();
  document.documentElement.style.colorScheme =
    theme === SensoryTheme.DAYLIGHT ? 'light' : 'dark';
}

function notifyBackgroundBadgeSync(): void {
  if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
    chrome.runtime.sendMessage({ type: 'DIHN_SYNC_BADGE' }, () => {
      void chrome.runtime.lastError;
    });
  }
}

function formatTimer(sec: number): string {
  const safe = Math.max(0, sec);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function playQuietWinTone(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    for (const [freq, off] of [
      [523.25, 0],
      [659.25, 0.1],
      [783.99, 0.2],
    ] as const) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + off);
      gain.gain.setValueAtTime(0.0001, now + off);
      gain.gain.exponentialRampToValueAtTime(0.05, now + off + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + off);
      osc.stop(now + off + 0.38);
    }
    setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 900);
  } catch {
    // ignore audio restrictions
  }
}

export function PopupApp() {
  const [config, setConfig] = useState<ExtensionConfig | null>(null);
  const [board, setBoard] = useState<CockpitBoardDto | null>(null);
  const [stats, setStats] = useState<FocusStatsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Login & Server settings
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [apiUrlInput, setApiUrlInput] = useState('https://dihn-api.vercel.app');
  const [webUrlInput, setWebUrlInput] = useState('https://dihn-navy.vercel.app');
  const [serverSettingsOpen, setServerSettingsOpen] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  // Popup workspace state
  const [activeTab, setActiveTab] = useState<PopupTab>('now');
  const [captureMode, setCaptureMode] = useState<CaptureMode>('ai_dump');
  const [captureText, setCaptureText] = useState('');
  const [captureBusy, setCaptureBusy] = useState(false);
  const [currentTabInfo, setCurrentTabInfo] = useState<{
    title: string;
    url: string;
    host: string;
  } | null>(null);

  // Timer & focus controls
  const [selectedPresetKey, setSelectedPresetKey] = useState('spark');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [driftedOpen, setDriftedOpen] = useState(false);
  const [distractionText, setDistractionText] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [audioState, setAudioState] = useState<AudioPlaybackState>({
    playing: false,
    soundscape: SoundscapeType.OFF,
    volume: 0.28,
  });

  // Memory Vault search
  const [vaultQuery, setVaultQuery] = useState('');
  const [searchRes, setSearchRes] = useState<UnifiedSearchResultDto | null>(null);

  // Toast
  const [toast, setToast] = useState<{
    message: string;
    actionLabel?: string;
    action?: () => Promise<void>;
  } | null>(null);

  const captureInputRef = useRef<HTMLInputElement>(null);
  const chimedSessionKeyRef = useRef<string | null>(null);

  const showToast = useCallback(
    (message: string, actionLabel?: string, action?: () => Promise<void>) => {
      setToast({ message, actionLabel, action });
    },
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 4800);
    return () => clearTimeout(id);
  }, [toast]);

  const loadWorkspace = useCallback(async () => {
    const cfg = await getExtConfig();
    setConfig(cfg);
    setApiUrlInput(cfg.apiUrl);
    setWebUrlInput(cfg.webAppUrl);
    applyPopupTheme(cfg.cachedTheme);

    void getFocusAudioState().then((liveAudio) => {
      setAudioState({
        playing: liveAudio.playing,
        soundscape: liveAudio.soundscape,
        volume: liveAudio.playing ? liveAudio.volume : cfg.soundVolume,
      });
    });

    if (!cfg.accessToken) {
      setBoard(null);
      setStats(null);
      setLoading(false);
      return;
    }

    try {
      const [nextBoard, nextStats] = await Promise.all([
        extApi.getBoard(),
        extApi.getFocusStats(),
      ]);
      setBoard(nextBoard);
      setStats(nextStats);
      setErrorMsg(null);
      applyPopupTheme(nextBoard.focusProfile.sensoryTheme);
      await saveExtConfig({ cachedTheme: nextBoard.focusProfile.sensoryTheme });
      notifyBackgroundBadgeSync();
    } catch (err) {
      if (err instanceof ExtApiError && err.status === 401) {
        await clearAuthToken();
        setConfig((prev) => (prev ? { ...prev, accessToken: '' } : prev));
        setBoard(null);
        setStats(null);
        setErrorMsg('انتهت جلستك — سجّل الدخول للمتابعة.');
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'تعذر الاتصال بخادم ذِهن.',
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();

    if (typeof chrome !== 'undefined' && chrome.tabs?.query) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const tab = tabs?.[0];
        if (tab?.url && /^https?:\/\//i.test(tab.url)) {
          try {
            const host = new URL(tab.url).hostname.replace(/^www\./, '');
            setCurrentTabInfo({
              title: tab.title?.trim() || host,
              url: tab.url,
              host,
            });
          } catch {
            setCurrentTabInfo(null);
          }
        }
      });
    }
  }, [loadWorkspace]);

  useEffect(() => {
    if (board && captureInputRef.current) {
      captureInputRef.current.focus();
    }
  }, [board]);

  const activeSession: FocusSessionDto | null = stats?.activeSession ?? null;

  useEffect(() => {
    if (activeSession?.status !== FocusSessionStatus.ACTIVE) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [activeSession?.status]);

  useEffect(() => {
    if (!board?.focusProfile) return;
    if (board.focusProfile.currentEnergy === EnergyState.HEAVY) {
      setSelectedPresetKey('spark');
    }
  }, [board?.focusProfile]);

  useEffect(() => {
    const q = vaultQuery.trim();
    if (!q || activeTab !== 'vault') {
      setSearchRes(null);
      return;
    }
    let cancelled = false;
    const id = setTimeout(() => {
      void extApi
        .searchWorkspace(q)
        .then((res) => {
          if (!cancelled) setSearchRes(res);
        })
        .catch(() => {
          if (!cancelled) setSearchRes(null);
        });
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [vaultQuery, activeTab]);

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
  const remainingSeconds =
    isTimed && plannedSeconds !== null
      ? Math.max(0, plannedSeconds - elapsedSeconds)
      : 0;
  const timedFinished =
    Boolean(activeSession) &&
    isTimed &&
    remainingSeconds === 0 &&
    activeSession?.status === FocusSessionStatus.ACTIVE;

  useEffect(() => {
    if (!timedFinished || !activeSession) return;
    const key = `${activeSession.id}:${plannedSeconds ?? 0}`;
    if (chimedSessionKeyRef.current === key) return;
    chimedSessionKeyRef.current = key;
    void stopFocusAudio().then((stopped) => setAudioState(stopped));
    void playFocusEndChime();
  }, [timedFinished, activeSession, plannedSeconds]);

  const activePreset =
    PRESETS.find((p) => p.key === selectedPresetKey) ?? PRESETS[0];
  const displaySeconds = activeSession
    ? isTimed
      ? remainingSeconds
      : elapsedSeconds
    : activePreset.seconds ?? 0;
  const progressPct = activeSession
    ? isTimed && plannedSeconds
      ? Math.max(0, Math.min(100, Math.round((remainingSeconds / plannedSeconds) * 100)))
      : 100
    : 100;

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setAuthBusy(true);
    setErrorMsg(null);
    try {
      await saveExtConfig({
        apiUrl: apiUrlInput,
        webAppUrl: webUrlInput,
      });
      const res = await extApi.login(email.trim(), password, apiUrlInput);
      await saveExtConfig({
        accessToken: res.accessToken,
        apiUrl: apiUrlInput,
        webAppUrl: webUrlInput,
      });
      setPassword('');
      setLoading(true);
      await loadWorkspace();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر تسجيل الدخول حالياً.',
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveServerUrls = async (e: FormEvent) => {
    e.preventDefault();
    const updated = await saveExtConfig({
      apiUrl: apiUrlInput,
      webAppUrl: webUrlInput,
    });
    setConfig(updated);
    setServerSettingsOpen(false);
    showToast('تم حفظ عناوين الخادم.');
    if (updated.accessToken) {
      await loadWorkspace();
    }
  };

  const handleLogout = async () => {
    const stopped = await stopFocusAudio();
    setAudioState(stopped);
    await clearAuthToken();
    setBoard(null);
    setStats(null);
    setConfig((prev) => (prev ? { ...prev, accessToken: '' } : prev));
    notifyBackgroundBadgeSync();
  };

  const handleOpenWebApp = () => {
    const targetUrl = config?.webAppUrl || 'https://dihn-navy.vercel.app';
    if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
      chrome.tabs.create({ url: targetUrl });
    } else {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const maybeAutoStartAudio = async () => {
    if (!board?.focusProfile.autoPlayAudioOnFocus) return;
    const preferred = board.focusProfile.soundscape;
    if (preferred === SoundscapeType.OFF) return;
    const vol = config?.soundVolume ?? audioState.volume;
    const nextAudio = await startFocusAudio(preferred, vol, true);
    setAudioState(nextAudio);
  };

  const handleToggleSoundscape = async () => {
    if (audioState.playing) {
      const stopped = await stopFocusAudio();
      setAudioState(stopped);
      return;
    }
    const preferred = board?.focusProfile.soundscape ?? SoundscapeType.BROWN;
    const target =
      preferred === SoundscapeType.OFF ? SoundscapeType.BROWN : preferred;
    const vol = config?.soundVolume ?? audioState.volume;
    const started = await startFocusAudio(target, vol, false);
    setAudioState(started);
  };

  const handleCycleSoundscape = async () => {
    if (!board) return;
    const current = board.focusProfile.soundscape;
    const idx = SOUNDSCAPE_CYCLE.indexOf(current);
    const nextType = SOUNDSCAPE_CYCLE[(idx + 1) % SOUNDSCAPE_CYCLE.length];
    setBoard((prev) =>
      prev
        ? {
            ...prev,
            focusProfile: { ...prev.focusProfile, soundscape: nextType },
          }
        : prev,
    );
    if (audioState.playing) {
      const vol = config?.soundVolume ?? audioState.volume;
      const switched = await startFocusAudio(nextType, vol, false);
      setAudioState(switched);
    }
    await extApi.updateFocusProfile({ soundscape: nextType });
    showToast(`صوت التركيز: ${SOUNDSCAPE_LABELS[nextType]}`);
  };

  const handleVolumeChange = async (nextVol: number) => {
    const updated = await setFocusAudioVolume(nextVol);
    setAudioState(updated);
    const savedCfg = await saveExtConfig({ soundVolume: updated.volume });
    setConfig(savedCfg);
  };

  const handleCycleEnergy = async () => {
    if (!board) return;
    const current = board.focusProfile.currentEnergy;
    const next = ENERGY_CYCLE[(ENERGY_CYCLE.indexOf(current) + 1) % ENERGY_CYCLE.length];
    await extApi.setLiveEnergy(next);
    await loadWorkspace();
    showToast(`طاقتك الآن: ${ENERGY_LABELS[next]}`);
  };

  const handleCaptureSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = captureText.trim();
    if (!trimmed || captureBusy) return;
    setCaptureBusy(true);
    try {
      if (captureMode === 'quick_task') {
        await extApi.createQuickTask(trimmed);
        showToast('أُضيفت المهمة مباشرة.');
      } else if (captureMode === 'memory_note') {
        const isUrl = /^https?:\/\/\S+$/i.test(trimmed);
        await extApi.parkMemoryNote(
          isUrl ? { url: trimmed, kind: MemoryNoteKind.LINK } : { title: trimmed },
        );
        showToast('حُفظت في خزنة الذاكرة.');
      } else {
        await extApi.submitBrainDump(trimmed);
        showToast('تم تفريغ الأفكار وترتيبها.');
      }
      setCaptureText('');
      await loadWorkspace();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر الحفظ.');
    } finally {
      setCaptureBusy(false);
    }
  };

  const handleSaveCurrentTab = async () => {
    if (!currentTabInfo || captureBusy) return;
    setCaptureBusy(true);
    try {
      const saved = await extApi.parkMemoryNote({
        title: currentTabInfo.title,
        url: currentTabInfo.url,
        kind: MemoryNoteKind.LINK,
      });
      await loadWorkspace();
      showToast(`حُفظ التبويب: ${currentTabInfo.host}`, 'حوّل لمهمة', async () => {
        await extApi.promoteCapture(saved.id);
        await loadWorkspace();
        showToast('تحوّل التبويب إلى مهمة.');
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ التبويب.');
    } finally {
      setCaptureBusy(false);
    }
  };

  const handleRunAction = async (key: string, fn: () => Promise<void>) => {
    setBusyAction(key);
    try {
      await fn();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setBusyAction(null);
    }
  };

  if (loading) {
    return (
      <div className="ext-shell">
        <div className="ext-card" style={{ minHeight: 220, justifyContent: 'center', alignItems: 'center' }}>
          <span className="ext-muted">جاري فتح ذِهن بهدوء...</span>
        </div>
      </div>
    );
  }

  // Unauthenticated Login View
  if (!config?.accessToken || !board) {
    return (
      <div className="ext-shell">
        <div className="ext-topbar">
          <span className="ext-brand">ذِهن</span>
          <button
            type="button"
            onClick={() => setServerSettingsOpen((v) => !v)}
            className="ext-pill"
          >
            <Settings size={13} />
            <span>إعدادات الخادم</span>
          </button>
        </div>

        <div className="ext-card">
          <div style={{ fontSize: 15, fontWeight: 700 }}>
            مساحتك التنفيذية في شريط المتصفح
          </div>
          <p className="ext-muted" style={{ margin: 0, fontSize: 12 }}>
            سجّل الدخول بحسابك في ذِهن لتفريغ أفكارك، حفظ التبويبات بنقرة واحدة، ومتابعة مهمتك الآن.
          </p>

          {serverSettingsOpen ? (
            <form onSubmit={handleSaveServerUrls} className="ext-subcard" style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              <label style={{ fontSize: 11 }} className="ext-secondary">
                رابط الخادم (API URL)
              </label>
              <input
                type="url"
                dir="ltr"
                value={apiUrlInput}
                onChange={(e) => setApiUrlInput(e.target.value)}
                className="ext-input"
              />
              <label style={{ fontSize: 11 }} className="ext-secondary">
                رابط تطبيق الويب (Web App URL)
              </label>
              <input
                type="url"
                dir="ltr"
                value={webUrlInput}
                onChange={(e) => setWebUrlInput(e.target.value)}
                className="ext-input"
              />
              <button type="submit" className="ext-soft-btn">
                حفظ العناوين
              </button>
            </form>
          ) : null}

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input
              type="email"
              required
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="ext-input"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="كلمة المرور"
              className="ext-input"
            />
            {errorMsg ? (
              <div style={{ color: 'var(--accent-text)', fontSize: 11.5 }}>{errorMsg}</div>
            ) : null}
            <button type="submit" disabled={authBusy} className="ext-cta">
              {authBusy ? 'جاري الدخول...' : 'دخول إلى ذِهن'}
            </button>
          </form>

          <button type="button" onClick={handleOpenWebApp} className="ext-soft-btn">
            <ExternalLink size={13} />
            <span>فتح ذِهن لإنشاء حساب جديد</span>
          </button>
        </div>
      </div>
    );
  }

  const nowTask = board.nowTask;
  const currentEnergy = board.focusProfile.currentEnergy;
  const EnergyIcon =
    currentEnergy === EnergyState.HEAVY
      ? Battery
      : currentEnergy === EnergyState.FLOW
        ? Flame
        : BatteryCharging;

  const displayedNotes = vaultQuery.trim()
    ? searchRes?.memoryNotes ?? []
    : board.memoryNotes.slice(0, 12);

  return (
    <div className="ext-shell">
      {/* Slim Header */}
      <div className="ext-topbar">
        <div className="ext-brand-row">
          <span className="ext-brand">ذِهن</span>
          <button
            type="button"
            onClick={() => void handleCycleEnergy()}
            className="ext-pill"
            title="اضغط لتبديل طاقتك الآن"
          >
            <EnergyIcon
              size={13}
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
        </div>

        <div className="ext-actions">
          <button
            type="button"
            onClick={handleOpenWebApp}
            className="ext-pill"
            title="فتح المساحة الكاملة في المتصفح"
          >
            <ExternalLink size={12} />
            <span>المساحة الكاملة</span>
          </button>
          <button
            type="button"
            onClick={() => setServerSettingsOpen((v) => !v)}
            className="ext-icon-btn"
            aria-label="إعدادات الإضافة"
            title="إعدادات الخادم والحساب"
          >
            <Settings size={14} />
          </button>
        </div>
      </div>

      {/* Collapsible Server & Account Popover */}
      {serverSettingsOpen ? (
        <div className="ext-card" style={{ gap: 8 }}>
          <div className="ext-row">
            <span style={{ fontWeight: 700, fontSize: 12 }}>إعدادات الإضافة</span>
            <button
              type="button"
              onClick={() => setServerSettingsOpen(false)}
              className="ext-muted"
              aria-label="إغلاق"
            >
              <X size={14} />
            </button>
          </div>
          <form onSubmit={handleSaveServerUrls} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <input
              type="url"
              dir="ltr"
              value={apiUrlInput}
              onChange={(e) => setApiUrlInput(e.target.value)}
              placeholder="API URL"
              className="ext-input"
            />
            <input
              type="url"
              dir="ltr"
              value={webUrlInput}
              onChange={(e) => setWebUrlInput(e.target.value)}
              placeholder="Web App URL"
              className="ext-input"
            />
            <div className="ext-row">
              <button type="submit" className="ext-cta" style={{ flex: 1 }}>
                حفظ الخادم
              </button>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="ext-soft-btn"
                style={{ color: 'var(--accent-text)' }}
              >
                <LogOut size={13} />
                <span>خروج</span>
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Zero-Friction Capture + 1-Tap Save Current Tab */}
      <div className="ext-card" style={{ gap: 8 }}>
        <div className="ext-row">
          <div className="ext-mode-strip">
            {(
              [
                ['ai_dump', 'تفريغ ذكي'],
                ['quick_task', 'مهمة سريعة'],
                ['memory_note', 'مذكرة'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCaptureMode(key)}
                className={`ext-mode-pill ${captureMode === key ? 'active' : ''}`}
              >
                {label}
              </button>
            ))}
          </div>

          {currentTabInfo ? (
            <button
              type="button"
              disabled={captureBusy}
              onClick={() => void handleSaveCurrentTab()}
              title={`احفظ: ${currentTabInfo.title}`}
              className="ext-soft-btn"
              style={{ color: 'var(--win-text)', borderColor: 'var(--win-border)' }}
            >
              <BookmarkPlus size={13} />
              <span className="ext-truncate" style={{ maxWidth: 86 }}>
                احفظ التبويب
              </span>
            </button>
          ) : null}
        </div>

        <form onSubmit={handleCaptureSubmit} style={{ display: 'flex', gap: 6 }}>
          <input
            ref={captureInputRef}
            type="text"
            value={captureText}
            onChange={(e) => setCaptureText(e.target.value)}
            placeholder={
              captureMode === 'ai_dump'
                ? 'فرّغ ما يشغل بالك الآن...'
                : captureMode === 'quick_task'
                  ? 'أضف مهمة مباشرة...'
                  : 'فكرة، ملاحظة، أو رابط...'
            }
            className="ext-input"
          />
          <button
            type="submit"
            disabled={captureBusy || !captureText.trim()}
            className="ext-cta"
            style={{ flexShrink: 0 }}
          >
            <Sparkles size={13} />
            <span>{captureBusy ? '...' : 'حفظ'}</span>
          </button>
        </form>
      </div>

      {/* Toast Feedback */}
      {toast ? (
        <div className="ext-toast">
          <span>{toast.message}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            {toast.actionLabel && toast.action ? (
              <button
                type="button"
                onClick={() => void toast.action?.()}
                style={{ color: 'var(--win-text)', fontWeight: 700, fontSize: 11 }}
              >
                {toast.actionLabel}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ext-muted"
              aria-label="إغلاق"
            >
              <X size={13} />
            </button>
          </div>
        </div>
      ) : null}

      {/* 3 Compact Tabs */}
      <div className="ext-tabs">
        <button
          type="button"
          onClick={() => setActiveTab('now')}
          className={`ext-tab ${activeTab === 'now' ? 'active' : ''}`}
        >
          الآن
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('today')}
          className={`ext-tab ${activeTab === 'today' ? 'active' : ''}`}
        >
          اليوم ({board.focusCapCount}/{board.focusCapMax})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('vault')}
          className={`ext-tab ${activeTab === 'vault' ? 'active' : ''}`}
        >
          الذاكرة ({board.memoryNotes.length})
        </button>
      </div>

      {/* TAB 1: NOW FOCUS STAGE */}
      {activeTab === 'now' ? (
        nowTask ? (
          <div className="ext-card">
            <div className="ext-row">
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-text)' }}>
                ● الآن فقط • {nowTask.estimatedMinutes} د
              </span>
              {nowTask.goalTitle ? (
                <span className="ext-pill ext-truncate" style={{ maxWidth: 155 }}>
                  {nowTask.goalTitle}
                </span>
              ) : null}
            </div>

            <div style={{ fontSize: 16, fontWeight: 800, lineHeight: 1.4 }}>
              {nowTask.title}
            </div>

            {/* 2-Min Entry Step + 1-Tap Shrink */}
            <div className="ext-subcard" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="ext-row">
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-text)' }}>
                  ✦ خطوة البداية (دقيقتان)
                </span>
                <button
                  type="button"
                  disabled={busyAction === 'stuck'}
                  onClick={() =>
                    void handleRunAction('stuck', async () => {
                      await extApi.shrinkEntryStep(nowTask.id);
                      await loadWorkspace();
                      showToast('صغّرنا الخطوة لبدء أسهل.');
                    })
                  }
                  className="ext-soft-btn"
                  style={{ padding: '3px 7px', fontSize: 10.5 }}
                >
                  {busyAction === 'stuck' ? '...' : 'صغّرها أكثر'}
                </button>
              </div>
              <div className="ext-secondary" style={{ fontSize: 12.5 }}>
                {nowTask.entryStep}
              </div>
            </div>

            {/* Linked Memory Notes if any */}
            {nowTask.linkedNotes && nowTask.linkedNotes.length > 0 ? (
              <div className="ext-subcard" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="ext-muted" style={{ fontSize: 10.5, fontWeight: 700 }}>
                  سياق مرتبط ({nowTask.linkedNotes.length}):
                </span>
                {nowTask.linkedNotes.slice(0, 2).map((n) => (
                  <div key={n.id} className="ext-row" style={{ fontSize: 11.5 }}>
                    <span className="ext-truncate">• {n.title}</span>
                    {n.url ? (
                      <a
                        href={n.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: 'var(--win-text)', flexShrink: 0 }}
                      >
                        فتح ↗
                      </a>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}

            {/* Visual Timer Bar & Presets */}
            <div className="ext-subcard" style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              <div className="ext-row">
                <span className="ext-muted" style={{ fontSize: 11 }}>
                  {activeSession
                    ? activeSession.status === FocusSessionStatus.PAUSED
                      ? 'متوقف مؤقتاً'
                      : activeSession.mode === FocusSessionMode.OPEN
                        ? 'وقت منقضٍ'
                        : 'الوقت المتبقي'
                    : 'المؤقت البصري'}
                </span>
                <span style={{ fontSize: 16, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                  {formatTimer(displaySeconds)}
                </span>
              </div>
              <div className="ext-progress-track">
                <div
                  className="ext-progress-fill"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {!activeSession ? (
                <div className="ext-wrap" style={{ paddingTop: 2 }}>
                  {PRESETS.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setSelectedPresetKey(p.key)}
                      className={`ext-mode-pill ${selectedPresetKey === p.key ? 'active' : ''}`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              ) : null}

              {/* Soundscape Audio Controls (Persistent via Chrome Offscreen) */}
              <div className="ext-audio-strip">
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                  <button
                    type="button"
                    onClick={() => void handleToggleSoundscape()}
                    className={`ext-mode-pill ${audioState.playing ? 'active' : ''}`}
                    title={
                      audioState.playing
                        ? 'إيقاف صوت التركيز'
                        : 'تشغيل ضوضاء التركيز (تستمر في الخلفية)'
                    }
                  >
                    {audioState.playing ? <Volume2 size={12} /> : <VolumeX size={12} />}
                    <span>{audioState.playing ? 'شغّال' : 'صوت التركيز'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCycleSoundscape()}
                    className="ext-mode-pill"
                    title="تبديل نوع الصوت (بنية / وردية / مطر)"
                  >
                    <span>
                      {SOUNDSCAPE_LABELS[
                        audioState.playing && audioState.soundscape !== SoundscapeType.OFF
                          ? audioState.soundscape
                          : board.focusProfile.soundscape === SoundscapeType.OFF
                            ? SoundscapeType.BROWN
                            : board.focusProfile.soundscape
                      ]}
                    </span>
                  </button>
                </div>
                {audioState.playing ? (
                  <input
                    type="range"
                    min={0.05}
                    max={0.75}
                    step={0.05}
                    value={audioState.volume}
                    onChange={(e) => void handleVolumeChange(Number(e.target.value))}
                    aria-label="مستوى صوت التركيز"
                    className="ext-volume-slider"
                  />
                ) : null}
              </div>
            </div>

            {/* Session & Completion Controls */}
            {!activeSession ? (
              <div className="ext-row">
                <button
                  type="button"
                  disabled={busyAction === 'start'}
                  onClick={() =>
                    void handleRunAction('start', async () => {
                      setNowMs(Date.now());
                      await extApi.startFocusSession({
                        taskId: nowTask.id,
                        mode: activePreset.mode,
                        plannedSeconds: activePreset.seconds,
                      });
                      await maybeAutoStartAudio();
                      await loadWorkspace();
                    })
                  }
                  className="ext-cta"
                  style={{ flex: 1 }}
                >
                  <Play size={14} />
                  <span>
                    {activePreset.key === 'spark'
                      ? 'ابدأ الدقيقتين الآن'
                      : `ابدأ (${activePreset.label})`}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={busyAction === 'done'}
                  onClick={() =>
                    void handleRunAction('done', async () => {
                      const stopped = await stopFocusAudio();
                      setAudioState(stopped);
                      await extApi.updateTask(nowTask.id, { bucket: TaskBucket.DONE });
                      playQuietWinTone();
                      await loadWorkspace();
                      showToast(
                        board.focusProfile.coachingTone === CoachingTone.DIRECT
                          ? `تم! أغلقت «${nowTask.title}».`
                          : `عاش! أتممت «${nowTask.title}».`,
                      );
                    })
                  }
                  className="ext-win-btn"
                >
                  <Check size={14} />
                  <span>أنجزتها</span>
                </button>
              </div>
            ) : timedFinished ? (
              <div className="ext-wrap">
                <button
                  type="button"
                  onClick={() =>
                    void handleRunAction('extend', async () => {
                      await extApi.extendFocusSession(activeSession.id, {
                        addSeconds: 900,
                      });
                      await maybeAutoStartAudio();
                      await loadWorkspace();
                    })
                  }
                  className="ext-cta"
                  style={{ flex: 1 }}
                >
                  واصل +١٥ د
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleRunAction('finish', async () => {
                      const stopped = await stopFocusAudio();
                      setAudioState(stopped);
                      await extApi.finishFocusSession(activeSession.id, {
                        status: FocusSessionStatus.COMPLETED,
                      });
                      await loadWorkspace();
                      showToast('حُفظت دقائق التركيز.');
                    })
                  }
                  className="ext-win-btn"
                >
                  حفظ وإنهاء
                </button>
              </div>
            ) : (
              <div className="ext-row">
                {activeSession.status === FocusSessionStatus.ACTIVE ? (
                  <button
                    type="button"
                    onClick={() =>
                      void handleRunAction('pause', async () => {
                        const stopped = await stopFocusAudio();
                        setAudioState(stopped);
                        await extApi.pauseFocusSession(activeSession.id);
                        await loadWorkspace();
                      })
                    }
                    className="ext-soft-btn"
                    style={{ flex: 1, padding: '8px 10px' }}
                  >
                    <Pause size={13} />
                    <span>إيقاف مؤقت</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      void handleRunAction('resume', async () => {
                        await extApi.resumeFocusSession(activeSession.id);
                        await maybeAutoStartAudio();
                        await loadWorkspace();
                      })
                    }
                    className="ext-cta"
                    style={{ flex: 1 }}
                  >
                    <Play size={13} />
                    <span>استئناف</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    void handleRunAction('finish', async () => {
                      const stopped = await stopFocusAudio();
                      setAudioState(stopped);
                      await extApi.finishFocusSession(activeSession.id, {
                        status: FocusSessionStatus.ENDED_EARLY,
                      });
                      await loadWorkspace();
                      showToast('حُفظ وقت التركيز.');
                    })
                  }
                  className="ext-soft-btn"
                  style={{ padding: '8px 10px' }}
                >
                  <Square size={12} />
                  <span>حفظ</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleRunAction('done', async () => {
                      const stopped = await stopFocusAudio();
                      setAudioState(stopped);
                      await extApi.updateTask(nowTask.id, { bucket: TaskBucket.DONE });
                      playQuietWinTone();
                      await loadWorkspace();
                      showToast(`عاش! أتممت «${nowTask.title}».`);
                    })
                  }
                  className="ext-win-btn"
                >
                  <Check size={14} />
                  <span>تمت</span>
                </button>
              </div>
            )}

            {/* Quick Initiation-Melt & Distraction Strip */}
            <div className="ext-wrap">
              {(board.todayQueue.length > 0 || board.later.length > 0) && !activeSession ? (
                <button
                  type="button"
                  disabled={busyAction === 'easier'}
                  onClick={() =>
                    void handleRunAction('easier', async () => {
                      const picked = await extApi.pickEasierTask();
                      await loadWorkspace();
                      if (picked) showToast(`بدّلنا إلى: «${picked.title}»`);
                    })
                  }
                  className="ext-soft-btn"
                >
                  <ArrowRightLeft size={12} />
                  <span>بدّل لمهمة أخف</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setDriftedOpen((v) => !v)}
                className="ext-soft-btn"
              >
                <span>تشتّت؟ اركنه وارجع</span>
              </button>
            </div>

            {driftedOpen ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleRunAction('drifted', async () => {
                    const res = await extApi.drifted(distractionText);
                    setDistractionText('');
                    setDriftedOpen(false);
                    await loadWorkspace();
                    showToast(res.refocusMessage);
                  });
                }}
                style={{ display: 'flex', gap: 6 }}
              >
                <input
                  autoFocus
                  type="text"
                  value={distractionText}
                  onChange={(e) => setDistractionText(e.target.value)}
                  placeholder="ما الذي شد انتباهك؟"
                  className="ext-input"
                />
                <button type="submit" className="ext-soft-btn">
                  اركن
                </button>
              </form>
            ) : null}
          </div>
        ) : (
          <div className="ext-card" style={{ textAlign: 'center', padding: '20px 14px' }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>لا توجد مهمة نشطة حالياً</div>
            <p className="ext-muted" style={{ margin: 0, fontSize: 12 }}>
              فرّغ فكرة بالأعلى، أو اختر مهمة من تبويب «اليوم».
            </p>
          </div>
        )
      ) : null}

      {/* TAB 2: TODAY QUEUE & WIN LOG */}
      {activeTab === 'today' ? (
        <div className="ext-card">
          <div className="ext-row">
            <span style={{ fontWeight: 700, fontSize: 12 }}>
              قائمة اليوم ({board.todayQueue.length})
            </span>
            <span className="ext-muted" style={{ fontSize: 11 }}>
              الحد: {board.focusCapCount}/{board.focusCapMax}
            </span>
          </div>

          {board.todayQueue.length === 0 ? (
            <div className="ext-muted" style={{ fontSize: 12, textAlign: 'center', padding: 10 }}>
              لا توجد مهام منتظرة في قائمة اليوم.
            </div>
          ) : (
            board.todayQueue.map((task: TaskDto) => (
              <div key={task.id} className="ext-subcard ext-row">
                <div style={{ minWidth: 0 }}>
                  <div className="ext-truncate" style={{ fontWeight: 600 }}>
                    {task.title}
                  </div>
                  <div className="ext-muted" style={{ fontSize: 11 }}>
                    {task.estimatedMinutes} د{task.goalTitle ? ` • ${task.goalTitle}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void handleRunAction(`now-${task.id}`, async () => {
                      await extApi.updateTask(task.id, { bucket: TaskBucket.NOW });
                      setActiveTab('now');
                      await loadWorkspace();
                    })
                  }
                  className="ext-soft-btn"
                  style={{ flexShrink: 0 }}
                >
                  الآن
                </button>
              </div>
            ))
          )}

          {board.doneToday.length > 0 ? (
            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 700, color: 'var(--win-text)' }}>
                <CheckCircle2 size={13} />
                <span>إنجازات اليوم ({board.doneToday.length})</span>
              </div>
              {board.doneToday.slice(0, 4).map((w) => (
                <div
                  key={w.id}
                  className="ext-truncate"
                  style={{
                    fontSize: 11.5,
                    padding: '5px 8px',
                    borderRadius: 9,
                    background: 'var(--win-soft)',
                  }}
                >
                  ✓ {w.title}
                </div>
              ))}
            </div>
          ) : null}

          {board.later.length > 0 ? (
            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
              <span className="ext-muted" style={{ fontSize: 11, fontWeight: 700 }}>
                من «لاحقاً» ({board.later.length}):
              </span>
              {board.later.slice(0, 4).map((task) => (
                <div key={task.id} className="ext-subcard ext-row">
                  <span className="ext-truncate" style={{ fontSize: 12 }}>
                    {task.title}
                  </span>
                  {board.focusCapCount < board.focusCapMax ? (
                    <button
                      type="button"
                      onClick={() =>
                        void handleRunAction(`pull-${task.id}`, async () => {
                          await extApi.updateTask(task.id, { bucket: TaskBucket.TODAY });
                          await loadWorkspace();
                          showToast('نُقلت لليوم.');
                        })
                      }
                      className="ext-soft-btn"
                      style={{ flexShrink: 0 }}
                    >
                      لليوم
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* TAB 3: MEMORY VAULT & SEARCH */}
      {activeTab === 'vault' ? (
        <div className="ext-card">
          <div style={{ position: 'relative' }}>
            <Search
              size={13}
              className="ext-muted"
              style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              value={vaultQuery}
              onChange={(e) => setVaultQuery(e.target.value)}
              placeholder="ابحث في خزنة الذاكرة..."
              className="ext-input"
              style={{ paddingRight: 30 }}
            />
          </div>

          {displayedNotes.length === 0 ? (
            <div className="ext-muted" style={{ fontSize: 12, textAlign: 'center', padding: 12 }}>
              {vaultQuery.trim()
                ? 'لا توجد مذكرات مطابقة.'
                : 'خزنة الذاكرة فارغة — احفظ أي تبويب أو فكرة بضغطة واحدة.'}
            </div>
          ) : (
            displayedNotes.map((note) => (
              <div key={note.id} className="ext-subcard" style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div className="ext-row">
                  <span style={{ fontWeight: 600, fontSize: 12.5 }} className="ext-truncate">
                    {note.title}
                  </span>
                  {note.linkedTaskId ? (
                    <span
                      style={{
                        fontSize: 10,
                        padding: '2px 6px',
                        borderRadius: 6,
                        background: 'var(--win-soft)',
                        color: 'var(--win-text)',
                        flexShrink: 0,
                      }}
                    >
                      مرتبطة بمهمة
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        void handleRunAction(`promote-${note.id}`, async () => {
                          await extApi.promoteCapture(note.id);
                          await loadWorkspace();
                          showToast('تحولت لمهمة مع بقاء المذكرة محفوظة.');
                        })
                      }
                      className="ext-soft-btn"
                      style={{ padding: '3px 7px', fontSize: 10.5, flexShrink: 0 }}
                    >
                      حوّل لمهمة
                    </button>
                  )}
                </div>
                {note.body ? (
                  <div className="ext-secondary" style={{ fontSize: 11.5 }}>
                    {note.body}
                  </div>
                ) : null}
                {note.url ? (
                  <a
                    href={note.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    dir="ltr"
                    className="ext-truncate"
                    style={{ fontSize: 11, color: 'var(--win-text)', textDecoration: 'none' }}
                  >
                    {note.url}
                  </a>
                ) : null}
              </div>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
