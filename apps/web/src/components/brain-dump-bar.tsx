'use client';

import {
  BrainDumpResultDto,
  BrainDumpSource,
  GoalDto,
  TaskBucket,
  TaskDto,
} from '@adhd-sec-brain/shared';
import { BookmarkPlus, CheckSquare, Mic, Sparkles, Square, X } from 'lucide-react';
import { FormEvent, KeyboardEvent, useRef, useState } from 'react';
import {
  formatRecordSeconds,
  useVoiceCapture,
} from '../hooks/use-voice-capture';
import { isTempId } from '../lib/optimistic-workspace-engine';

export type CaptureMode = 'ai_dump' | 'quick_task' | 'memory_note';

interface Props {
  isSubmitting: boolean;
  lastTriage: BrainDumpResultDto | null;
  goals: GoalDto[];
  onSubmitDump: (rawText: string, source: BrainDumpSource) => Promise<void>;
  onSubmitQuickTask: (title: string) => Promise<void>;
  onSubmitQuickNote: (text: string) => Promise<void>;
  onDismissTriage: () => void;
  onQuickMoveTask: (task: TaskDto, nextBucket: TaskBucket) => Promise<void>;
  onMoveToParking: (task: TaskDto) => Promise<void>;
  onLinkGoal: (taskId: string, goalId: string | null) => Promise<void>;
}

const MODE_OPTIONS: Array<{
  key: CaptureMode;
  label: string;
  placeholder: string;
  ctaLabel: string;
}> = [
  {
    key: 'ai_dump',
    label: 'تفريغ ذكي',
    placeholder: 'فرّغ ذهنك هنا... جملة أو أفكار مبعثرة',
    ctaLabel: 'فرّغ',
  },
  {
    key: 'quick_task',
    label: 'مهمة سريعة',
    placeholder: 'أضف مهمة مباشرة الآن...',
    ctaLabel: 'أضف مهمة',
  },
  {
    key: 'memory_note',
    label: 'مذكرة / رابط',
    placeholder: 'اركن فكرة أو ملاحظة أو رابط https://...',
    ctaLabel: 'احفظ',
  },
];

export function BrainDumpBar({
  isSubmitting,
  lastTriage,
  goals,
  onSubmitDump,
  onSubmitQuickTask,
  onSubmitQuickNote,
  onDismissTriage,
  onQuickMoveTask,
  onMoveToParking,
  onLinkGoal,
}: Props) {
  const [text, setText] = useState('');
  const [mode, setMode] = useState<CaptureMode>('ai_dump');
  const [source, setSource] = useState<BrainDumpSource>(BrainDumpSource.TEXT);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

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
      textareaRef.current?.focus();
    },
  });

  const activeMode = MODE_OPTIONS.find((m) => m.key === mode) ?? MODE_OPTIONS[0];

  const submitCurrent = async () => {
    stopIfRecording();
    const trimmed = text.trim();
    if (!trimmed || isSubmitting) return;
    if (mode === 'quick_task') {
      await onSubmitQuickTask(trimmed);
    } else if (mode === 'memory_note') {
      await onSubmitQuickNote(trimmed);
    } else {
      await onSubmitDump(trimmed, source);
    }
    setText('');
    setSource(BrainDumpSource.TEXT);
    clearVoiceError();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await submitCurrent();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitCurrent();
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="نوع الإدخال">
        {MODE_OPTIONS.map((opt) => {
          const active = mode === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMode(opt.key)}
              className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium border smooth-t flex items-center gap-1.5"
              style={{
                background: active ? 'var(--accent-soft)' : 'transparent',
                borderColor: active ? 'var(--accent-border)' : 'transparent',
                color: active ? 'var(--accent-text)' : 'var(--text-muted)',
              }}
            >
              {opt.key === 'ai_dump' ? (
                <Sparkles className="w-3.5 h-3.5" />
              ) : opt.key === 'quick_task' ? (
                <CheckSquare className="w-3.5 h-3.5" />
              ) : (
                <BookmarkPlus className="w-3.5 h-3.5" />
              )}
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl surface-input p-2 flex items-end gap-2 max-w-full smooth-t"
      >
        <textarea
          id="brain-dump-input"
          aria-label={activeMode.placeholder}
          ref={textareaRef}
          rows={text.includes('\n') || text.length > 55 ? 2 : 1}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (source !== BrainDumpSource.TEXT && !e.target.value) {
              setSource(BrainDumpSource.TEXT);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={activeMode.placeholder}
          className="flex-1 min-w-0 w-full bg-transparent px-2.5 py-2 text-sm leading-snug text-[var(--text-primary)] resize-none no-scrollbar placeholder:text-[var(--text-placeholder)] rounded-lg"
        />

        <button
          type="button"
          disabled={transcribing}
          onClick={() => void toggleVoice()}
          aria-label={recording ? 'إيقاف التسجيل' : 'تسجيل صوتي'}
          className="shrink-0 min-h-[38px] px-2.5 sm:px-3 py-2 rounded-xl text-xs font-medium smooth-t flex items-center gap-1.5 border"
          style={{
            background: recording ? 'var(--accent-soft)' : 'var(--bg-card)',
            borderColor: recording ? 'var(--accent-border)' : 'var(--border-subtle)',
            color: recording ? 'var(--accent-text)' : 'var(--text-secondary)',
          }}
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
          className={`shrink-0 min-h-[38px] whitespace-nowrap ${
            text.trim() ? 'cta-primary' : 'cta-tonal'
          } disabled:opacity-45 disabled:pointer-events-none px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold smooth-t flex items-center gap-1.5`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{isSubmitting ? 'جاري الحفظ...' : activeMode.ctaLabel}</span>
        </button>
      </form>

      {voiceError ? (
        <div
          className="rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-xs border"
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

      {lastTriage ? (
        <div className="rounded-2xl surface-card px-4 py-3 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[var(--text-primary)]">
              <span className="font-bold" style={{ color: 'var(--accent-text)' }}>
                نتيجة الفرز:
              </span>
              <span>{lastTriage.summary}</span>
            </div>
            <button
              type="button"
              onClick={onDismissTriage}
              aria-label="إغلاق ملخص الفرز"
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {lastTriage.createdTasks.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {lastTriage.createdTasks.map((t) => {
                const pendingTemp = isTempId(t.id);
                return (
                <div
                  key={t.id}
                  className={`flex flex-wrap items-center gap-2 px-2.5 py-1.5 rounded-xl surface-input ${pendingTemp ? 'opacity-80' : ''}`}
                >
                  <span className="text-[var(--text-primary)] truncate max-w-[180px]">
                    {t.title}
                  </span>
                  <span className="text-xs px-1.5 py-0.5 rounded surface-card text-[var(--text-secondary)]">
                    {t.bucket === TaskBucket.NOW
                      ? 'الآن'
                      : t.bucket === TaskBucket.TODAY
                        ? 'اليوم'
                        : 'لاحقاً'}
                  </span>
                  {t.bucket === TaskBucket.LATER ? (
                    <button
                      type="button"
                      disabled={pendingTemp}
                      onClick={() => onQuickMoveTask(t, TaskBucket.TODAY)}
                      className="text-xs hover:underline disabled:opacity-40"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      لليوم
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={pendingTemp}
                      onClick={() => onQuickMoveTask(t, TaskBucket.LATER)}
                      className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-40"
                    >
                      لاحقاً
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={pendingTemp}
                    onClick={() => onMoveToParking(t)}
                    className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-40"
                  >
                    للذاكرة
                  </button>
                  {goals.length > 0 ? (
                    <select
                      aria-label="ربط بهدف"
                      disabled={pendingTemp}
                      value={t.goalId ?? ''}
                      onChange={(e) =>
                        void onLinkGoal(t.id, e.target.value ? e.target.value : null)
                      }
                      className="surface-input rounded-md px-1.5 py-0.5 text-xs disabled:opacity-40"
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
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
