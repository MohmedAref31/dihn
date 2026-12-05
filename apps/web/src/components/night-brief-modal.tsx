'use client';

import {
  MorningEnergy,
  NightBriefDto,
  TaskDto,
} from '@adhd-sec-brain/shared';
import { Mic, Moon, Square, X } from 'lucide-react';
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
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl bg-[#1A1518] border border-white/12 p-5 sm:p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#FAF6F8] flex items-center gap-2">
              <Moon className="w-4 h-4 text-[#5EEAD4]" />
              <span>إغلاق المساء — تهيئة غدٍ بهدوء</span>
            </h2>
            <p className="text-xs text-[#9E9398] leading-relaxed">
              اختر أول حركة لليوم الجديد (تُفعَّل تلقائياً بعد ٤:٠٠ صباحاً بدون إزعاج لمهمتك الآن).
            </p>
          </div>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9E9398] hover:text-white hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {candidateTasks.length > 0 ? (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#D8CFD3]">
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
                      className={`px-3 py-1.5 rounded-xl text-xs smooth-t text-start max-w-full truncate ${
                        active
                          ? 'bg-[#34A876]/20 text-[#5EEAD4] border border-[#34A876]/45 font-semibold'
                          : 'bg-white/[0.04] hover:bg-white/[0.08] text-[#D8CFD3] border border-white/[0.06]'
                      }`}
                    >
                      {task.title}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#D8CFD3]">
              أو اكتب أو سجّل صوتياً أول خطوة لغدٍ:
            </label>
            <div className="flex items-center gap-2">
              <input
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
                className="flex-1 bg-[#121012] border border-white/10 focus:border-[#5EEAD4]/60 rounded-xl px-3.5 py-2.5 text-sm text-[#FAF6F8] outline-none placeholder:text-[#6E656A]"
              />
              <button
                type="button"
                disabled={transcribing}
                onClick={() => void toggleVoice()}
                aria-label={recording ? 'إيقاف التسجيل' : 'تسجيل صوتي'}
                className={`px-3 py-2.5 rounded-xl text-xs font-medium smooth-t flex items-center gap-1.5 shrink-0 ${
                  recording
                    ? 'bg-[#E12D48]/25 text-[#FDA4AF] border border-[#E12D48]/50'
                    : 'bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[#C8BFC3]'
                } disabled:opacity-50`}
              >
                {recording ? (
                  <>
                    <span className="w-2 h-2 rounded-full bg-[#E12D48] animate-pulse" />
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
              <div className="rounded-xl bg-[#E09F3E]/10 border border-[#E09F3E]/30 px-3 py-2 flex items-center justify-between gap-2 text-xs text-[#F4C97A]">
                <span>{voiceError}</span>
                <button
                  type="button"
                  onClick={clearVoiceError}
                  aria-label="إغلاق تنبيه الصوت"
                  className="text-[#F4C97A]/80 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : null}
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#D8CFD3]">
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
                    className={`rounded-2xl p-3 text-start border smooth-t space-y-1 ${
                      active
                        ? 'bg-[#E12D48]/15 border-[#E12D48]/45 text-[#FAF6F8]'
                        : 'bg-white/[0.03] border-white/[0.07] text-[#C8BFC3] hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.label}</div>
                    <div className="text-[10px] text-[#9E9398] leading-snug">
                      {opt.hint}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {errorMsg ? (
            <div className="rounded-xl bg-[#E12D48]/12 border border-[#E12D48]/30 px-3 py-2 text-xs text-[#FDA4AF]">
              {errorMsg}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {pendingBrief ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleClear}
                className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-[#E12D48]/20 text-xs text-[#FDA4AF] disabled:opacity-50"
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
                className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs text-[#D8CFD3]"
              >
                إغلاق
              </button>
              <button
                type="submit"
                disabled={busy || transcribing || !canSave}
                className="px-4 py-2 rounded-xl bg-[#34A876] hover:bg-[#3EBC86] text-[#0B1912] text-xs font-bold disabled:opacity-45"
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
