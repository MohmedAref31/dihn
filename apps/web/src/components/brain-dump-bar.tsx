'use client';

import {
  BrainDumpResultDto,
  BrainDumpSource,
  GoalDto,
  TaskBucket,
  TaskDto,
} from '@adhd-sec-brain/shared';
import { Mic, Sparkles, Square, X } from 'lucide-react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  formatRecordSeconds,
  useVoiceCapture,
} from '../hooks/use-voice-capture';

interface Props {
  isSubmitting: boolean;
  lastTriage: BrainDumpResultDto | null;
  goals: GoalDto[];
  onSubmitDump: (rawText: string, source: BrainDumpSource) => Promise<void>;
  onDismissTriage: () => void;
  onQuickMoveTask: (task: TaskDto, nextBucket: TaskBucket) => Promise<void>;
  onMoveToParking: (task: TaskDto) => Promise<void>;
  onLinkGoal: (taskId: string, goalId: string | null) => Promise<void>;
}

export function BrainDumpBar({
  isSubmitting,
  lastTriage,
  goals,
  onSubmitDump,
  onDismissTriage,
  onQuickMoveTask,
  onMoveToParking,
  onLinkGoal,
}: Props) {
  const [text, setText] = useState('');
  const [source, setSource] = useState<BrainDumpSource>(BrainDumpSource.TEXT);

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
      setText((prev) => (prev.trim() ? `${prev.trim()}، ${transcript}` : transcript));
      setSource(BrainDumpSource.VOICE);
      inputRef.current?.focus();
    },
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    stopIfRecording();
    const trimmed = text.trim();
    if (!trimmed || isSubmitting) return;
    await onSubmitDump(trimmed, source);
    setText('');
    setSource(BrainDumpSource.TEXT);
    clearVoiceError();
  };

  return (
    <div className="space-y-3">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-[#1A1619] border border-white/[0.09] focus-within:border-[#E12D48]/60 p-1.5 sm:p-2 flex items-center gap-1.5 sm:gap-2 max-w-full overflow-hidden smooth-t"
      >
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (source !== BrainDumpSource.TEXT && !e.target.value) {
              setSource(BrainDumpSource.TEXT);
            }
          }}
          placeholder="فرّغ ذهنك هنا... اكتب أو سجّل أي فكرة مبعثرة وسأرتبها عنك"
          className="flex-1 min-w-0 w-full bg-transparent px-2.5 sm:px-3 py-2 text-sm text-[#F4EFF1] outline-none placeholder:text-[#786E73]"
        />

        <button
          type="button"
          disabled={transcribing}
          onClick={() => void toggleVoice()}
          aria-label={recording ? 'إيقاف التسجيل' : 'تسجيل صوتي'}
          className={`shrink-0 px-2.5 sm:px-3 py-2 rounded-xl text-xs font-medium smooth-t flex items-center gap-1.5 ${
            recording
              ? 'bg-[#E12D48]/25 text-[#FDA4AF] border border-[#E12D48]/50'
              : 'bg-white/[0.04] hover:bg-white/[0.08] text-[#C8BFC3]'
          } disabled:opacity-50`}
        >
          {recording ? (
            <>
              <Square className="w-3 h-3 fill-current" />
              <span className="tabular-nums">{formatRecordSeconds(recordSeconds)}</span>
            </>
          ) : (
            <>
              <Mic className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {transcribing ? 'جاري التحويل...' : 'صوت'}
              </span>
            </>
          )}
        </button>

        <button
          type="submit"
          disabled={isSubmitting || transcribing || !text.trim()}
          className="shrink-0 whitespace-nowrap crimson-cta disabled:opacity-45 disabled:pointer-events-none px-3 sm:px-4 py-2 rounded-xl text-xs font-bold smooth-t flex items-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{isSubmitting ? 'جاري الفرز...' : 'فرّغ'}</span>
        </button>
      </form>

      {voiceError ? (
        <div className="rounded-xl bg-[#E09F3E]/10 border border-[#E09F3E]/30 px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-[#F4C97A]">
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

      {lastTriage ? (
        <div className="rounded-2xl bg-[#191518] border border-white/[0.08] px-4 py-3 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#EFE9EC]">
              <span className="text-[#FDA4AF] font-bold">نتيجة الفرز:</span>
              <span>{lastTriage.summary}</span>
            </div>
            <button
              type="button"
              onClick={onDismissTriage}
              aria-label="إغلاق ملخص الفرز"
              className="text-[#8E8388] hover:text-white p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {lastTriage.createdTasks.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {lastTriage.createdTasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.06]"
                >
                  <span className="text-[#EFE9EC] truncate max-w-[180px]">{t.title}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-[#C8BFC3]">
                    {t.bucket === TaskBucket.NOW
                      ? 'الآن'
                      : t.bucket === TaskBucket.TODAY
                        ? 'اليوم'
                        : 'لاحقاً'}
                  </span>
                  {t.bucket === TaskBucket.LATER ? (
                    <button
                      type="button"
                      onClick={() => onQuickMoveTask(t, TaskBucket.TODAY)}
                      className="text-[10px] text-[#FDA4AF] hover:underline"
                    >
                      لليوم
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onQuickMoveTask(t, TaskBucket.LATER)}
                      className="text-[10px] text-[#9E9398] hover:text-white"
                    >
                      لاحقاً
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onMoveToParking(t)}
                    className="text-[10px] text-[#9E9398] hover:text-white"
                  >
                    موقف الأفكار
                  </button>
                  {goals.length > 0 ? (
                    <select
                      aria-label="ربط بهدف"
                      value={t.goalId ?? ''}
                      onChange={(e) =>
                        void onLinkGoal(t.id, e.target.value ? e.target.value : null)
                      }
                      className="bg-black/40 border border-white/10 rounded-md px-1.5 py-0.5 text-[10px] text-[#D8CFD3] outline-none"
                    >
                      <option value="">بدون هدف</option>
                      {goals.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.title}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
