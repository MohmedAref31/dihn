'use client';

import {
  AiKeyStatusDto,
  AiKeyTestResultDto,
  AiProviderName,
  CoachingTone,
  computeNextPrayerAnchor,
  findPrayerCityByKey,
  FocusProfileDto,
  inferDefaultPrayerLocationFromTimezone,
  MAX_DEFAULT_FOCUS_MINUTES,
  MAX_SPOTLIGHT_GOALS_CAP,
  MIN_DEFAULT_FOCUS_MINUTES,
  MIN_SPOTLIGHT_GOALS_CAP,
  PRAYER_BUFFER_OPTIONS,
  PRAYER_CALC_METHOD_LABELS_AR,
  PRAYER_CITIES,
  PrayerCalcMethod,
  SensoryTheme,
  SoundscapeType,
  VisualTimerStyle,
  WorkweekPreset,
} from '@adhd-sec-brain/shared';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Coffee,
  Compass,
  KeyRound,
  LocateFixed,
  LogOut,
  Minus,
  Plus,
  RotateCcw,
  Settings,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { getBrowserTimeZone } from '../lib/api-client';
import { requestBrowserNotificationPermission } from '../lib/nudges';
import { SOUNDSCAPE_LABELS } from '../lib/soundscape-engine';
import { THEME_OPTIONS } from '../lib/theme-engine';

interface Props {
  open: boolean;
  profile: FocusProfileDto;
  keys: AiKeyStatusDto[];
  soundVolume: number;
  onSoundVolumeChange: (volume: number) => void;
  onClose: () => void;
  onUpdateProfile: (patch: Partial<FocusProfileDto>) => Promise<void>;
  onRerunOnboarding: () => void;
  onSaveKey: (provider: AiProviderName, apiKey: string) => Promise<void>;
  onTestKey: (provider: AiProviderName) => Promise<AiKeyTestResultDto>;
  onDeleteKey: (provider: AiProviderName) => Promise<void>;
  onLogout: () => void;
}

const PROVIDER_META: Array<{
  provider: AiProviderName;
  label: string;
  hint: string;
  url: string;
  urlLabel: string;
}> = [
  {
    provider: 'gemini',
    label: 'Google Gemini',
    hint: 'الأفضل للتفريغ العربي وتحويل الرسائل الصوتية لنص.',
    url: 'https://aistudio.google.com/apikey',
    urlLabel: 'مفتاح مجاني من AI Studio',
  },
  {
    provider: 'groq',
    label: 'Groq (Llama + Whisper)',
    hint: 'سريع جداً ومجاني للترتيب وتحويل الصوت عبر Whisper كبديل احتياطي.',
    url: 'https://console.groq.com/keys',
    urlLabel: 'مفتاح مجاني من Groq',
  },
  {
    provider: 'openrouter',
    label: 'OpenRouter',
    hint: 'يدعم نماذج مجانية متعددة كخيار إضافي.',
    url: 'https://openrouter.ai/keys',
    urlLabel: 'مفتاح مجاني من OpenRouter',
  },
];

const QUICK_DEFAULT_MINUTES = [2, 15, 25, 45] as const;

export function SettingsDrawer({
  open,
  profile,
  keys,
  soundVolume,
  onSoundVolumeChange,
  onClose,
  onUpdateProfile,
  onRerunOnboarding,
  onSaveKey,
  onTestKey,
  onDeleteKey,
  onLogout,
}: Props) {
  const [tab, setTab] = useState<'profile' | 'dopamine' | 'ai'>('profile');
  const [newBreakItem, setNewBreakItem] = useState('');
  const [defaultMinutesDraft, setDefaultMinutesDraft] = useState(
    String(profile.defaultFocusMinutes),
  );
  const [locatingGps, setLocatingGps] = useState(false);
  const [inputs, setInputs] = useState<Record<AiProviderName, string>>({
    gemini: '',
    groq: '',
    openrouter: '',
  });
  const [busyProvider, setBusyProvider] = useState<AiProviderName | null>(null);
  const [testingProvider, setTestingProvider] = useState<AiProviderName | null>(null);
  const [testResults, setTestResults] = useState<
    Partial<Record<AiProviderName, AiKeyTestResultDto>>
  >({});
  const [confirmDeleteProvider, setConfirmDeleteProvider] = useState<AiProviderName | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setDefaultMinutesDraft(String(profile.defaultFocusMinutes));
  }, [profile.defaultFocusMinutes]);

  const effectivePrayerLocation = useMemo(() => {
    const savedCity = findPrayerCityByKey(profile.prayerCityKey);
    if (
      profile.prayerLat !== null &&
      profile.prayerLng !== null &&
      profile.prayerCalcMethod !== null
    ) {
      return {
        cityKey: profile.prayerCityKey ?? '',
        lat: profile.prayerLat,
        lng: profile.prayerLng,
        method: profile.prayerCalcMethod,
        labelAr: savedCity?.labelAr ?? `موقع مخصص (${profile.prayerLat.toFixed(2)}, ${profile.prayerLng.toFixed(2)})`,
        isInferred: false,
      };
    }
    const inferred = inferDefaultPrayerLocationFromTimezone(getBrowserTimeZone());
    return {
      cityKey: inferred.key,
      lat: inferred.lat,
      lng: inferred.lng,
      method: inferred.method,
      labelAr: inferred.labelAr,
      isInferred: true,
    };
  }, [
    profile.prayerCityKey,
    profile.prayerLat,
    profile.prayerLng,
    profile.prayerCalcMethod,
  ]);

  const nextPrayerPreview = useMemo(() => {
    if (!profile.prayerPresetEnabled) return null;
    return computeNextPrayerAnchor(new Date(), {
      lat: effectivePrayerLocation.lat,
      lng: effectivePrayerLocation.lng,
      method: effectivePrayerLocation.method,
      bufferMinutes: profile.prayerBufferMinutes,
    });
  }, [
    profile.prayerPresetEnabled,
    profile.prayerBufferMinutes,
    effectivePrayerLocation,
  ]);

  useEffect(() => {
    if (!open) {
      setErrorMsg(null);
      setConfirmDeleteProvider(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  const statusMap = new Map(keys.map((k) => [k.provider, k]));

  const handleToggleNotifications = async () => {
    if (profile.notificationsEnabled) {
      await onUpdateProfile({ notificationsEnabled: false });
      return;
    }
    const granted = await requestBrowserNotificationPermission();
    if (!granted) {
      setErrorMsg('تعذر تفعيل الإشعارات. تأكد من السماح بها في المتصفح.');
      return;
    }
    await onUpdateProfile({ notificationsEnabled: true });
  };

  const handleAddBreakItem = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newBreakItem.trim();
    if (!trimmed) return;
    if (profile.dopamineMenu.includes(trimmed)) {
      setNewBreakItem('');
      return;
    }
    const next = [...profile.dopamineMenu, trimmed].slice(0, 10);
    await onUpdateProfile({ dopamineMenu: next });
    setNewBreakItem('');
  };

  const handleRemoveBreakItem = async (item: string) => {
    const next = profile.dopamineMenu.filter((x) => x !== item);
    if (next.length === 0) return;
    await onUpdateProfile({ dopamineMenu: next });
  };

  const handleSaveKey = async (e: FormEvent, provider: AiProviderName) => {
    e.preventDefault();
    const raw = inputs[provider]?.trim();
    if (!raw) return;
    setBusyProvider(provider);
    setErrorMsg(null);
    try {
      await onSaveKey(provider, raw);
      setInputs((prev) => ({ ...prev, [provider]: '' }));
      setTestResults((prev) => {
        const next = { ...prev };
        delete next[provider];
        return next;
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر حفظ المفتاح.');
    } finally {
      setBusyProvider(null);
    }
  };

  const handleTestKey = async (provider: AiProviderName) => {
    setTestingProvider(provider);
    setErrorMsg(null);
    try {
      const result = await onTestKey(provider);
      setTestResults((prev) => ({ ...prev, [provider]: result }));
    } catch (err) {
      setTestResults((prev) => ({
        ...prev,
        [provider]: {
          provider,
          ok: false,
          status: 'error',
          message: err instanceof Error ? err.message : 'تعذر اختبار المفتاح.',
          modelUsed: null,
        },
      }));
    } finally {
      setTestingProvider(null);
    }
  };

  const handleDeleteKey = async (provider: AiProviderName) => {
    setBusyProvider(provider);
    setErrorMsg(null);
    try {
      await onDeleteKey(provider);
      setTestResults((prev) => {
        const next = { ...prev };
        delete next[provider];
        return next;
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر حذف المفتاح.');
    } finally {
      setBusyProvider(null);
    }
  };

  const commitDefaultMinutes = async (raw: number) => {
    const clamped = Math.min(
      MAX_DEFAULT_FOCUS_MINUTES,
      Math.max(MIN_DEFAULT_FOCUS_MINUTES, Math.round(raw)),
    );
    setDefaultMinutesDraft(String(clamped));
    if (clamped !== profile.defaultFocusMinutes) {
      await onUpdateProfile({ defaultFocusMinutes: clamped });
    }
  };

  const handleSelectCity = async (cityKey: string) => {
    const city = findPrayerCityByKey(cityKey);
    if (!city) return;
    await onUpdateProfile({
      prayerCityKey: city.key,
      prayerLat: city.lat,
      prayerLng: city.lng,
      prayerCalcMethod: city.method,
    });
  };

  const handleDetectGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErrorMsg('المتصفح لا يدعم تحديد الموقع تلقائياً. اختر مدينتك من القائمة.');
      return;
    }
    setLocatingGps(true);
    setErrorMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        void onUpdateProfile({
          prayerCityKey: null,
          prayerLat: lat,
          prayerLng: lng,
          prayerCalcMethod:
            profile.prayerCalcMethod ?? effectivePrayerLocation.method,
        }).finally(() => setLocatingGps(false));
      },
      () => {
        setLocatingGps(false);
        setErrorMsg('تعذر الحصول على الموقع. تأكد من صلاحية الموقع أو اختر مدينتك يدوياً.');
      },
      { timeout: 10000, maximumAge: 600_000 },
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 backdrop-blur-sm flex justify-end"
      style={{ background: 'var(--modal-backdrop)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-drawer-title"
        className="drawer-in w-full max-w-lg h-full surface-panel p-5 sm:p-6 space-y-5 overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="settings-drawer-title" className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Settings className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span>إعدادات ذِهن وملف التركيز</span>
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

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl surface-card">
          {(
            [
              ['profile', 'ملف التركيز'],
              ['dopamine', 'قائمة الشحن'],
              ['ai', 'مفاتيح AI'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className="py-2 rounded-xl text-xs font-bold smooth-t"
              style={{
                background: tab === key ? 'var(--accent-soft)' : 'transparent',
                color: tab === key ? 'var(--accent-text)' : 'var(--text-muted)',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {errorMsg ? (
          <div
            role="alert"
            className="rounded-xl px-3 py-2 text-xs surface-danger flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        {tab === 'profile' ? (
          <div className="space-y-5 text-xs">
            {/* Coaching Tone */}
            <div className="space-y-2">
              <div className="font-semibold text-[var(--text-secondary)]">أسلوب التشجيع:</div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    [CoachingTone.WARM, 'رفيق دافئ'],
                    [CoachingTone.DIRECT, 'محفّز مباشر'],
                    [CoachingTone.CALM, 'هادئ ومختصر'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => void onUpdateProfile({ coachingTone: val })}
                    className="py-2 px-2.5 rounded-xl border font-medium smooth-t"
                    style={{
                      background:
                        profile.coachingTone === val
                          ? 'var(--accent-soft)'
                          : 'var(--bg-card)',
                      borderColor:
                        profile.coachingTone === val
                          ? 'var(--accent-border)'
                          : 'var(--border-subtle)',
                      color:
                        profile.coachingTone === val
                          ? 'var(--accent-text)'
                          : 'var(--text-primary)',
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Sensory Theme */}
            <div className="space-y-2">
              <div className="font-semibold text-[var(--text-secondary)]">المظهر الحسي:</div>
              <div className="grid grid-cols-3 gap-2">
                {THEME_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => void onUpdateProfile({ sensoryTheme: opt.value })}
                    className="p-2.5 rounded-xl border text-start space-y-1.5 smooth-t"
                    style={{
                      background:
                        profile.sensoryTheme === opt.value
                          ? 'var(--accent-soft)'
                          : 'var(--bg-card)',
                      borderColor:
                        profile.sensoryTheme === opt.value
                          ? 'var(--accent-border)'
                          : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-1">
                      {opt.swatches.map((hex) => (
                        <span
                          key={hex}
                          className="w-3.5 h-3.5 rounded-full border border-black/20"
                          style={{ background: hex }}
                        />
                      ))}
                    </div>
                    <div className="font-bold text-[var(--text-primary)]">{opt.label}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Visual Timer Style */}
            <div className="space-y-2">
              <div className="font-semibold text-[var(--text-secondary)]">شكل المؤقت البصري:</div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    [VisualTimerStyle.DISK, 'قرص مرئي'],
                    [VisualTimerStyle.BAR, 'شريط هادئ'],
                    [VisualTimerStyle.MINIMAL, 'دقائق فقط'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => void onUpdateProfile({ timerStyle: val })}
                    className="py-2 px-2.5 rounded-xl border font-medium smooth-t"
                    style={{
                      background:
                        profile.timerStyle === val
                          ? 'var(--accent-soft)'
                          : 'var(--bg-card)',
                      borderColor:
                        profile.timerStyle === val
                          ? 'var(--accent-border)'
                          : 'var(--border-subtle)',
                      color:
                        profile.timerStyle === val
                          ? 'var(--accent-text)'
                          : 'var(--text-primary)',
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Soundscape + Auto-Play */}
            <div className="space-y-2">
              <div className="font-semibold text-[var(--text-secondary)]">
                صوت التركيز الافتراضي:
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(Object.values(SoundscapeType) as SoundscapeType[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void onUpdateProfile({ soundscape: s })}
                    className="py-2 px-3 rounded-xl border font-medium smooth-t"
                    style={{
                      background:
                        profile.soundscape === s ? 'var(--win-soft)' : 'var(--bg-card)',
                      borderColor:
                        profile.soundscape === s
                          ? 'var(--win-border)'
                          : 'var(--border-subtle)',
                      color:
                        profile.soundscape === s
                          ? 'var(--win-text)'
                          : 'var(--text-primary)',
                    }}
                  >
                    {SOUNDSCAPE_LABELS[s]}
                  </button>
                ))}
              </div>
              <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl surface-card cursor-pointer">
                <span className="text-[var(--text-secondary)]">
                  تشغيل الصوت تلقائياً عند بدء جلسة التركيز
                </span>
                <input
                  type="checkbox"
                  checked={profile.autoPlayAudioOnFocus}
                  onChange={(e) =>
                    void onUpdateProfile({ autoPlayAudioOnFocus: e.target.checked })
                  }
                />
              </label>
              {profile.soundscape !== SoundscapeType.OFF ? (
                <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl surface-card">
                  <span className="text-[var(--text-secondary)] shrink-0">
                    مستوى صوت الخلفية
                  </span>
                  <input
                    type="range"
                    min={0.05}
                    max={0.75}
                    step={0.05}
                    value={soundVolume}
                    onChange={(e) => onSoundVolumeChange(Number(e.target.value))}
                    className="w-32 accent-[var(--win)]"
                  />
                </div>
              ) : null}
            </div>

            {/* Focus Defaults & Safe Caps */}
            <div className="space-y-4">
              <div className="space-y-2">
                <label
                  htmlFor="settings-default-minutes"
                  className="block text-[var(--text-secondary)] font-semibold"
                >
                  مدة الجلسة الافتراضية (١ إلى ١٨٠ دقيقة)
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {QUICK_DEFAULT_MINUTES.map((mins) => {
                    const active = profile.defaultFocusMinutes === mins;
                    return (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => void commitDefaultMinutes(mins)}
                        className="pressable min-h-[36px] px-3 py-1 rounded-xl border text-xs font-medium smooth-t tabular-nums"
                        style={{
                          background: active ? 'var(--accent-soft)' : 'var(--bg-card)',
                          borderColor: active ? 'var(--accent-border)' : 'var(--border-subtle)',
                          color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                        }}
                      >
                        {mins === 2 ? '٢ د شرارة' : `${mins} د`}
                      </button>
                    );
                  })}
                  <div className="inline-flex items-center gap-1.5 ms-auto">
                    <input
                      id="settings-default-minutes"
                      type="number"
                      inputMode="numeric"
                      min={MIN_DEFAULT_FOCUS_MINUTES}
                      max={MAX_DEFAULT_FOCUS_MINUTES}
                      value={defaultMinutesDraft}
                      onChange={(e) => setDefaultMinutesDraft(e.target.value)}
                      onBlur={() => {
                        const parsed = Number(defaultMinutesDraft);
                        void commitDefaultMinutes(
                          Number.isFinite(parsed) && parsed > 0
                            ? parsed
                            : profile.defaultFocusMinutes,
                        );
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const parsed = Number(defaultMinutesDraft);
                          void commitDefaultMinutes(
                            Number.isFinite(parsed) && parsed > 0
                              ? parsed
                              : profile.defaultFocusMinutes,
                          );
                        }
                      }}
                      className="w-20 min-h-[36px] surface-input rounded-xl px-2.5 py-1 text-center font-bold tabular-nums"
                    />
                    <span className="text-[var(--text-muted)]">د</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="settings-hyperfocus" className="block text-[var(--text-secondary)] font-semibold">
                    تنبيه الاستغراق الطويل
                  </label>
                  <select
                    id="settings-hyperfocus"
                    value={profile.hyperfocusCheckMinutes ?? ''}
                    onChange={(e) =>
                      void onUpdateProfile({
                        hyperfocusCheckMinutes: e.target.value
                          ? Number(e.target.value)
                          : null,
                      })
                    }
                    className="w-full min-h-[38px] surface-input rounded-xl px-3 py-2"
                  >
                    <option value="45">بعد ٤٥ دقيقة</option>
                    <option value="60">بعد ٦٠ دقيقة</option>
                    <option value="">إيقاف</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="settings-today-cap" className="block text-[var(--text-secondary)] font-semibold">
                    حد مهام اليوم (٢ إلى ٤)
                  </label>
                  <select
                    id="settings-today-cap"
                    value={profile.maxTodayCap}
                    onChange={(e) =>
                      void onUpdateProfile({ maxTodayCap: Number(e.target.value) })
                    }
                    className="w-full min-h-[38px] surface-input rounded-xl px-3 py-2"
                  >
                    <option value={2}>٢ مهام (خفيف جداً)</option>
                    <option value={3}>٣ مهام (موصى به)</option>
                    <option value={4}>٤ مهام</option>
                  </select>
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label htmlFor="settings-goals-cap" className="block text-[var(--text-secondary)] font-semibold">
                    حد الأهداف النشطة (١ إلى ١٠)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label="تقليل حد الأهداف النشطة"
                        disabled={profile.maxSpotlightGoals <= MIN_SPOTLIGHT_GOALS_CAP}
                        onClick={() =>
                          void onUpdateProfile({
                            maxSpotlightGoals: Math.max(
                              MIN_SPOTLIGHT_GOALS_CAP,
                              profile.maxSpotlightGoals - 1,
                            ),
                          })
                        }
                        className="pressable min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl surface-card disabled:opacity-35"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        id="settings-goals-cap"
                        type="number"
                        inputMode="numeric"
                        min={MIN_SPOTLIGHT_GOALS_CAP}
                        max={MAX_SPOTLIGHT_GOALS_CAP}
                        value={profile.maxSpotlightGoals}
                        onChange={(e) => {
                          const parsed = Number(e.target.value);
                          if (!Number.isFinite(parsed)) return;
                          const clamped = Math.min(
                            MAX_SPOTLIGHT_GOALS_CAP,
                            Math.max(MIN_SPOTLIGHT_GOALS_CAP, Math.round(parsed)),
                          );
                          void onUpdateProfile({ maxSpotlightGoals: clamped });
                        }}
                        className="w-16 min-h-[38px] surface-input rounded-xl px-2 py-1 text-center font-bold tabular-nums"
                      />
                      <button
                        type="button"
                        aria-label="زيادة حد الأهداف النشطة"
                        disabled={profile.maxSpotlightGoals >= MAX_SPOTLIGHT_GOALS_CAP}
                        onClick={() =>
                          void onUpdateProfile({
                            maxSpotlightGoals: Math.min(
                              MAX_SPOTLIGHT_GOALS_CAP,
                              profile.maxSpotlightGoals + 1,
                            ),
                          })
                        }
                        className="pressable min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl surface-card disabled:opacity-35"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-xs text-[var(--text-muted)]">
                      {profile.maxSpotlightGoals === 3
                        ? 'موصى به لتوازن التركيز.'
                        : profile.maxSpotlightGoals <= 4
                          ? 'نطاق مريح للذهن.'
                          : ''}
                    </span>
                  </div>
                  {profile.maxSpotlightGoals > 4 ? (
                    <p
                      className="text-xs leading-relaxed pt-0.5"
                      style={{ color: 'var(--amber-text)' }}
                    >
                      وجود أكثر من ٤ أهداف نشطة معاً قد يزيد التشتت، ويُوصى بـ ٣ أهداف في دائرة التركيز.
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1">
                  <label htmlFor="settings-workweek" className="block text-[var(--text-secondary)] font-semibold">
                    أيام العمل المتكررة
                  </label>
                  <select
                    id="settings-workweek"
                    value={profile.workweekPreset}
                    onChange={(e) =>
                      void onUpdateProfile({
                        workweekPreset: e.target.value as WorkweekPreset,
                      })
                    }
                    className="w-full min-h-[38px] surface-input rounded-xl px-3 py-2"
                  >
                    <option value={WorkweekPreset.SUN_THU}>الأحد إلى الخميس</option>
                    <option value={WorkweekPreset.MON_FRI}>الإثنين إلى الجمعة</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="settings-logical-day" className="block text-[var(--text-secondary)] font-semibold">
                    بداية اليوم المنطقي
                  </label>
                  <select
                    id="settings-logical-day"
                    value={profile.logicalDayStartHour}
                    onChange={(e) =>
                      void onUpdateProfile({
                        logicalDayStartHour: Number(e.target.value),
                      })
                    }
                    className="w-full min-h-[38px] surface-input rounded-xl px-3 py-2"
                  >
                    {[2, 3, 4, 5, 6].map((h) => (
                      <option key={h} value={h}>
                        {h}:٠٠ ص
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-[var(--text-muted)] leading-snug">
                    تُحسب المهام السابقة بعد هذه الساعة حتى لا يُسجّل السهر كتأخير.
                  </p>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label htmlFor="settings-evening-hour" className="block text-[var(--text-secondary)] font-semibold">
                    بداية تذكير المساء
                  </label>
                  <select
                    id="settings-evening-hour"
                    value={profile.eveningWindDownHour}
                    onChange={(e) =>
                      void onUpdateProfile({
                        eveningWindDownHour: Number(e.target.value),
                      })
                    }
                    className="w-full min-h-[38px] surface-input rounded-xl px-3 py-2"
                  >
                    {[18, 19, 20, 21, 22].map((h) => (
                      <option key={h} value={h}>
                        {h - 12}:٠٠ م
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Prayer Anchor Settings */}
            <div className="space-y-3 pt-4 border-t border-[var(--border-subtle)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-[var(--text-secondary)]">
                  <Compass className="w-4 h-4 shrink-0" style={{ color: 'var(--win-text)' }} />
                  <span>مواقيت الصلاة (مؤقت حتى الصلاة القادمة)</span>
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
                  <span className="sr-only">تفعيل خيار حتى الصلاة القادمة</span>
                  <input
                    type="checkbox"
                    checked={profile.prayerPresetEnabled}
                    onChange={(e) =>
                      void onUpdateProfile({ prayerPresetEnabled: e.target.checked })
                    }
                  />
                </label>
              </div>

              {profile.prayerPresetEnabled ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label htmlFor="settings-prayer-city" className="block text-[var(--text-muted)]">
                        المدينة
                      </label>
                      <select
                        id="settings-prayer-city"
                        value={effectivePrayerLocation.cityKey}
                        onChange={(e) => void handleSelectCity(e.target.value)}
                        className="w-full min-h-[38px] surface-input rounded-xl px-3 py-2"
                      >
                        {!effectivePrayerLocation.cityKey ? (
                          <option value="">{effectivePrayerLocation.labelAr}</option>
                        ) : null}
                        {PRAYER_CITIES.map((city) => (
                          <option key={city.key} value={city.key}>
                            {city.labelAr} ({city.countryAr})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="settings-prayer-method" className="block text-[var(--text-muted)]">
                        طريقة الحساب
                      </label>
                      <select
                        id="settings-prayer-method"
                        value={effectivePrayerLocation.method}
                        onChange={(e) =>
                          void onUpdateProfile({
                            prayerLat: effectivePrayerLocation.lat,
                            prayerLng: effectivePrayerLocation.lng,
                            prayerCalcMethod: e.target.value as PrayerCalcMethod,
                          })
                        }
                        className="w-full min-h-[38px] surface-input rounded-xl px-3 py-2"
                      >
                        {(Object.keys(PRAYER_CALC_METHOD_LABELS_AR) as PrayerCalcMethod[]).map(
                          (m) => (
                            <option key={m} value={m}>
                              {PRAYER_CALC_METHOD_LABELS_AR[m]}
                            </option>
                          ),
                        )}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-1">
                      <div className="text-[var(--text-muted)]">هامش التهيؤ قبل الأذان:</div>
                      <div className="flex flex-wrap gap-1.5">
                        {PRAYER_BUFFER_OPTIONS.map((mins) => {
                          const active = profile.prayerBufferMinutes === mins;
                          return (
                            <button
                              key={mins}
                              type="button"
                              onClick={() =>
                                void onUpdateProfile({ prayerBufferMinutes: mins })
                              }
                              className="pressable min-h-[34px] px-2.5 py-1 rounded-xl border text-xs font-medium smooth-t tabular-nums"
                              style={{
                                background: active ? 'var(--win-soft)' : 'var(--bg-card)',
                                borderColor: active ? 'var(--win-border)' : 'var(--border-subtle)',
                                color: active ? 'var(--win-text)' : 'var(--text-secondary)',
                              }}
                            >
                              {mins === 0 ? 'بدون' : `${mins} د`}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={locatingGps}
                      onClick={handleDetectGps}
                      className="pressable min-h-[38px] px-3 py-1.5 rounded-xl surface-card hover:border-[var(--win-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <LocateFixed className="w-3.5 h-3.5" style={{ color: 'var(--win-text)' }} />
                      <span>{locatingGps ? 'جاري التحديد...' : 'تحديد موقعي'}</span>
                    </button>
                  </div>

                  {nextPrayerPreview ? (
                    <p
                      className="text-xs leading-relaxed"
                      style={{ color: 'var(--win-text)' }}
                    >
                      الصلاة القادمة: <strong>{nextPrayerPreview.prayerNameAr}</strong> خلال{' '}
                      <span className="tabular-nums">{nextPrayerPreview.remainingMinutes}</span> د
                      {nextPrayerPreview.bufferMinutes > 0
                        ? ` (بعد احتساب ${nextPrayerPreview.bufferMinutes} د للتهيؤ)`
                        : ''}{' '}
                      في {effectivePrayerLocation.labelAr}
                      {effectivePrayerLocation.isInferred ? ' (افتراضي حسب توقيتك).' : '.'}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  الميزة مخفية من المؤقت حالياً. يمكنك تفعيلها في أي وقت.
                </p>
              )}
            </div>

            {/* Browser Notifications & Re-run Onboarding */}
            <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => void handleToggleNotifications()}
                className="w-full flex items-center justify-between p-3 rounded-xl surface-card"
              >
                <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                  <Bell className="w-4 h-4" />
                  <span>إشعارات المتصفح الهادئة (نهاية المؤقت/الاستراحة)</span>
                </span>
                <span
                  className="text-xs px-2 py-0.5 rounded-full font-bold"
                  style={{
                    background: profile.notificationsEnabled
                      ? 'var(--win-soft)'
                      : 'var(--bg-input)',
                    color: profile.notificationsEnabled
                      ? 'var(--win-text)'
                      : 'var(--text-muted)',
                  }}
                >
                  {profile.notificationsEnabled ? 'مفعّل' : 'متوقف'}
                </span>
              </button>

              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRerunOnboarding();
                  }}
                  className="px-3 py-2 rounded-xl surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>إعادة جولة التخصيص</span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="min-h-[38px] px-3 py-2 rounded-xl flex items-center gap-1.5 font-semibold"
                  style={{
                    background: 'var(--danger-soft)',
                    color: 'var(--danger-text)',
                  }}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>تسجيل الخروج</span>
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {tab === 'dopamine' ? (
          <div className="space-y-4 text-xs">
            <p className="text-[var(--text-muted)] leading-relaxed flex items-start gap-2">
              <Coffee className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--win-text)' }} />
              <span>
                تظهر هذه القائمة أثناء استراحات الـ ٥ دقائق لتمنحك شحناً سريعاً بعيداً عن
                الدوّامة الرقمية.
              </span>
            </p>

            <form onSubmit={handleAddBreakItem} className="flex items-center gap-2">
              <input
                type="text"
                aria-label="نشاط استراحة سريع"
                value={newBreakItem}
                onChange={(e) => setNewBreakItem(e.target.value)}
                maxLength={120}
                placeholder="أضف نشاط استراحة سريع (مثل: استمع لآية / تمشّ دقيقتين)..."
                className="flex-1 surface-input rounded-xl px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={!newBreakItem.trim() || profile.dopamineMenu.length >= 10}
                className="px-3 py-2 rounded-xl cta-primary font-bold disabled:opacity-45 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة</span>
              </button>
            </form>

            <div className="space-y-1.5">
              {profile.dopamineMenu.map((item) => (
                <div
                  key={item}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl surface-card"
                >
                  <span className="text-[var(--text-primary)]">{item}</span>
                  <button
                    type="button"
                    disabled={profile.dopamineMenu.length <= 1}
                    onClick={() => void handleRemoveBreakItem(item)}
                    className="p-1 text-[var(--text-muted)] hover:text-[var(--accent-text)] disabled:opacity-30"
                    aria-label="حذف"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {tab === 'ai' ? (
          <div className="space-y-3 text-xs">
            <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
              <KeyRound className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
              <span>مفاتيح الذكاء الاصطناعي الخاصة بك</span>
            </div>
            <p className="text-[var(--text-muted)] leading-relaxed flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--win-text)' }} />
              <span>
                تُشفّر مفاتيحك بـ AES-256-GCM ولا تُشارك مع أي مستخدم آخر.
              </span>
            </p>

            {PROVIDER_META.map((meta) => {
              const status = statusMap.get(meta.provider);
              const configured = Boolean(status?.configured);
              const busy = busyProvider === meta.provider;
              return (
                <form
                  key={meta.provider}
                  onSubmit={(e) => handleSaveKey(e, meta.provider)}
                  className="rounded-2xl surface-card p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-2">
                        <span>{meta.label}</span>
                        {configured ? (
                          <span
                            className="text-xs px-2 py-0.5 rounded-full font-medium"
                            style={{ background: 'var(--win-soft)', color: 'var(--win-text)' }}
                          >
                            مُفعّل ({status?.keyHint})
                          </span>
                        ) : (
                          <span className="text-xs px-2 py-0.5 rounded-full surface-input text-[var(--text-muted)]">
                            غير مضاف
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        {meta.hint}
                      </p>
                    </div>
                    <a
                      href={meta.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs hover:underline"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      {meta.urlLabel} ↗
                    </a>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="password"
                      aria-label={`مفتاح ${meta.label}`}
                      dir="ltr"
                      value={inputs[meta.provider]}
                      onChange={(e) =>
                        setInputs((prev) => ({
                          ...prev,
                          [meta.provider]: e.target.value,
                        }))
                      }
                      placeholder={
                        configured
                          ? 'أدخل مفتاحاً جديداً لاستبدال الحالي'
                          : 'ألصق مفتاح API هنا...'
                      }
                      className="flex-1 min-w-[180px] min-h-[38px] surface-input rounded-xl px-3 py-1.5 text-xs"
                    />
                    <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="submit"
                      disabled={busy || !inputs[meta.provider].trim()}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl cta-primary disabled:opacity-45 text-xs font-semibold shrink-0"
                    >
                      {busy ? '...' : 'حفظ'}
                    </button>
                    {configured ? (
                      <>
                        <button
                          type="button"
                          disabled={busy || testingProvider === meta.provider}
                          onClick={() => void handleTestKey(meta.provider)}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-xl surface-card hover:border-[var(--accent-border)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0 disabled:opacity-45"
                        >
                          {testingProvider === meta.provider ? '...' : 'اختبار المفتاح'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            setConfirmDeleteProvider((prev) =>
                              prev === meta.provider ? null : meta.provider,
                            )
                          }
                          className="min-h-[38px] px-2.5 py-1.5 rounded-xl surface-card text-xs text-[var(--text-secondary)] hover:text-[var(--danger-text)] shrink-0"
                        >
                          حذف
                        </button>
                      </>
                    ) : null}
                    </div>
                  </div>
                  {testResults[meta.provider] ? (
                    <div
                      role="status"
                      className="rounded-xl px-3 py-2 text-xs flex items-center gap-2 border"
                      style={{
                        background: testResults[meta.provider]!.ok
                          ? 'var(--win-soft)'
                          : testResults[meta.provider]!.status === 'rate_limited'
                            ? 'var(--amber-soft)'
                            : 'var(--danger-soft)',
                        borderColor: testResults[meta.provider]!.ok
                          ? 'var(--win-border)'
                          : testResults[meta.provider]!.status === 'rate_limited'
                            ? 'var(--amber-border)'
                            : 'var(--danger-border)',
                        color: testResults[meta.provider]!.ok
                          ? 'var(--win-text)'
                          : testResults[meta.provider]!.status === 'rate_limited'
                            ? 'var(--amber-text)'
                            : 'var(--danger-text)',
                      }}
                    >
                      {testResults[meta.provider]!.ok ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{testResults[meta.provider]!.message}</span>
                    </div>
                  ) : null}
                  {confirmDeleteProvider === meta.provider ? (
                    <div
                      role="alert"
                      className="rounded-xl p-2.5 surface-danger flex items-center justify-between gap-2 text-xs"
                    >
                      <span>حذف مفتاح {meta.label}؟</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            await handleDeleteKey(meta.provider);
                            setConfirmDeleteProvider(null);
                          }}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg cta-danger font-semibold disabled:opacity-50"
                        >
                          تأكيد
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteProvider(null)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg surface-card text-[var(--text-secondary)]"
                        >
                          إلغاء
                        </button>
                      </div>
                    </div>
                  ) : null}
                </form>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}
