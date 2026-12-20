'use client';

import {
  MorningEnergy,
  NightBriefDto,
  TaskDto,
} from '@adhd-sec-brain/shared';
import { AlertCircle, Mic, Moon, Square, X } from 'lucide-react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  formatRecordSeconds,
  useVoiceCapture,
} from '../hooks/use-voice-capture';

interface Props {
  open: boolean;
  candidateTasks: TaskDto[];
  pendingBrief: NightBriefDto | null;
  onClose: () => void;
  onSave: (payload: {
    taskId?: string | null;
    firstMoveTitle?: string;
    morningEnergy: MorningEnergy;
  }) => Promise<void>;
  onClear: () => Promise<void>;
}

const ENERGY_OPTIONS: Array<{
  value: MorningEnergy;
  label: string;
  hint: string;
}> = [
  {
    value: MorningEnergy.HEAVY,
    label: 'ثقيل',
    hint: 'يقترح شرارة دقيقتين فور فتح ذِهن',
  },
  {
    value: MorningEnergy.OK,
    label: 'متوسط',
    hint: 'انطلاقة هادئة ومتوازنة',
  },
  {
    value: MorningEnergy.SHARP,
    label: 'عالي',
    hint: 'طاقة كاملة لأول مهمة',
  },
];

export function NightBriefModal({
  open,
  candidateTasks,
  pendingBrief,
  onClose,
  onSave,
  onClear,
}: Props) {
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [customTitle, setCustomTitle] = useState('');
  const [morningEnergy, setMorningEnergy] = useState<MorningEnergy>(
    MorningEnergy.OK,
  );
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const {
    recording,
    transcribing,
    recordSeconds,
    voiceError,
    toggleVoice,
    stopIfRecording,
    clearVoiceError,
  } = useVoiceCapture({
    onTranscript: (transcript) => {
      setSelectedTaskId(null);
      setCustomTitle((prev) => {
        const combined = prev.trim() ? `${prev.trim()}، ${transcript}` : transcript;
        return combined.slice(0, 240);
      });
      inputRef.current?.focus();
    },
  });

  useEffect(() => {
    if (!open) {
      stopIfRecording(true);
      clearVoiceError();
      return;
    }
    setErrorMsg(null);
    if (pendingBrief) {
      setSelectedTaskId(pendingBrief.taskId);
      setCustomTitle(pendingBrief.taskId ? '' : pendingBrief.firstMoveTitle);
      setMorningEnergy(pendingBrief.morningEnergy);
    } else {
      setSelectedTaskId(null);
      setCustomTitle('');
      setMorningEnergy(MorningEnergy.OK);
    }
  }, [open, pendingBrief, stopIfRecording, clearVoiceError]);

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

  const canSave = Boolean(selectedTaskId || customTitle.trim());

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    stopIfRecording(false);
    if (!canSave) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await onSave({
        taskId: selectedTaskId,
        firstMoveTitle: selectedTaskId ? undefined : customTitle.trim(),
        morningEnergy,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر حفظ إغلاق المساء.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleClear = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await onClear();
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر إلغاء إغلاق المساء.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 backdrop-blur-sm flex items-center justify-center p-4"
      style={{ background: 'var(--modal-backdrop)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="night-brief-title"
        className="w-full max-w-lg rounded-3xl surface-panel p-5 sm:p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 id="night-brief-title" className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Moon className="w-4 h-4" style={{ color: 'var(--win-text)' }} />
              <span>إغلاق المساء — تهيئة غدٍ بهدوء</span>
            </h2>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              اختر أول حركة لليوم الجديد (تُفعَّل تلقائياً بعد الفجر بدون إزعاج لمهمتك الآن).
            </p>
          </div>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {candidateTasks.length > 0 ? (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                أو اختر من مهامك الحالية:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {candidateTasks.slice(0, 8).map((task) => {
                  const active = selectedTaskId === task.id;
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => {
                        setSelectedTaskId(active ? null : task.id);
                        if (!active) setCustomTitle('');
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs smooth-t text-start max-w-full truncate border"
                      style={{
                        background: active ? 'var(--win-soft)' : 'var(--bg-card)',
                        borderColor: active ? 'var(--win-border)' : 'var(--border-subtle)',
                        color: active ? 'var(--win-text)' : 'var(--text-secondary)',
                        fontWeight: active ? 600 : 400,
                      }}
                    >
                      {task.title}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label htmlFor="night-brief-custom-title" className="block text-xs font-semibold text-[var(--text-secondary)]">
              أو اكتب أو سجّل صوتياً أول خطوة لغدٍ:
            </label>
            <div className="flex items-center gap-2">
              <input
                id="night-brief-custom-title"
                ref={inputRef}
                type="text"
                maxLength={240}
                value={customTitle}
                onChange={(e) => {
                  setCustomTitle(e.target.value);
                  if (e.target.value.trim()) {
                    setSelectedTaskId(null);
                  }
                }}
                placeholder="مثال: مراجعة مسودة التقرير لمدة دقيقتين..."
                className="flex-1 surface-input rounded-xl px-3.5 py-2.5 text-sm"
              />
              <button
                type="button"
                disabled={transcribing}
                onClick={() => void toggleVoice()}
                aria-label={recording ? 'إيقاف التسجيل' : 'تسجيل صوتي'}
                className="px-3 py-2.5 rounded-xl text-xs font-medium smooth-t flex items-center gap-1.5 shrink-0 border disabled:opacity-50"
                style={{
                  background: recording ? 'var(--accent-soft)' : 'var(--bg-card)',
                  borderColor: recording ? 'var(--accent-border)' : 'var(--border-subtle)',
                  color: recording ? 'var(--accent-text)' : 'var(--text-secondary)',
                }}
              >
                {recording ? (
                  <>
                    <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: 'var(--accent)' }} />
                    <Square className="w-3 h-3 fill-current" />
                    <span className="tabular-nums">
                      {formatRecordSeconds(recordSeconds)}
                    </span>
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">
                      {transcribing ? 'جاري التفريغ...' : 'صوت'}
                    </span>
                  </>
                )}
              </button>
            </div>
            {voiceError ? (
              <div
                className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs"
                style={{
                  background: 'var(--amber-soft)',
                  borderColor: 'var(--amber-border)',
                  color: 'var(--amber-text)',
                }}
              >
                <span>{voiceError}</span>
                <button
                  type="button"
                  onClick={clearVoiceError}
                  aria-label="إغلاق تنبيه الصوت"
                  className="opacity-80 hover:opacity-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : null}
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--text-secondary)]">
              طاقة الصباح المتوقعة:
            </div>
            <div className="grid grid-cols-3 gap-2">
              {ENERGY_OPTIONS.map((opt) => {
                const active = morningEnergy === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMorningEnergy(opt.value)}
                    className="rounded-2xl p-3 text-start border smooth-t space-y-1"
                    style={{
                      background: active ? 'var(--accent-soft)' : 'var(--bg-card)',
                      borderColor: active ? 'var(--accent-border)' : 'var(--border-subtle)',
                      color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    <div className="text-xs font-bold">{opt.label}</div>
                    <div className="text-xs text-[var(--text-muted)] leading-snug">
                      {opt.hint}
                    </div>
                  </button>
                );
              })}
            </div>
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

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {pendingBrief ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleClear}
                className="min-h-[36px] px-3.5 py-2 rounded-xl text-xs font-medium disabled:opacity-50"
                style={{
                  background: 'var(--danger-soft)',
                  color: 'var(--danger-text)',
                }}
              >
                إلغاء المساء
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl surface-card text-xs text-[var(--text-secondary)]"
              >
                إغلاق
              </button>
              <button
                type="submit"
                disabled={busy || transcribing || !canSave}
                className="px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-45"
                style={{ background: 'var(--win)', color: 'var(--win-on)' }}
              >
                {busy ? 'جاري الحفظ...' : 'حفظ لغدٍ'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
