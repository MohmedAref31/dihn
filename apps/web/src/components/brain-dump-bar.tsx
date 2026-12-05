'use client';

import {
  BrainDumpResultDto,
  BrainDumpSource,
  GoalDto,
  TaskBucket,
  TaskDto,
} from '@adhd-sec-brain/shared';
import { Mic, MicOff, Sparkles, X } from 'lucide-react';
import { FormEvent, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal?: boolean;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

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
  const [voiceLang, setVoiceLang] = useState<'ar-EG' | 'ar-SA'>('ar-EG');
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const baseTextRef = useRef('');

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    setVoiceSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));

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
      recognitionRef.current?.stop();
    };
  }, []);

  const mapVoiceError = (code: string): string => {
    switch (code) {
      case 'not-allowed':
      case 'service-not-allowed':
        return 'صلاحية الميكروفون مرفوضة — افتح إذن الميكروفون من شريط المتصفح وجرّب مرة أخرى.';
      case 'audio-capture':
        return 'لم يُعثر على ميكروفون متصل أو أن تطبيقاً آخر يستخدمه.';
      case 'no-speech':
        return 'لم يتم التقاط صوت واضح — اقترب من الميكروفون وجرّب مجدداً.';
      case 'network':
        return 'تعذر الاتصال بخدمة التعرف الصوتي في المتصفح (تحقق من الشبكة).';
      default:
        return 'تعذر بدء التسجيل الصوتي — يمكنك الكتابة مباشرة هنا.';
    }
  };

  const toggleVoice = () => {
    setVoiceError(null);

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceError('التسجيل الصوتي يتطلب Chrome أو Edge.');
      return;
    }

    const rec = new Recognition();
    rec.lang = voiceLang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    baseTextRef.current = text.trim();

    rec.onresult = (event) => {
      const finals: string[] = [];
      const interims: string[] = [];

      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const part = res?.[0]?.transcript?.trim() ?? '';
        if (!part) continue;
        if (res.isFinal) finals.push(part);
        else interims.push(part);
      }

      const spoken = [...finals, ...interims].join(' ').trim();
      if (spoken) {
        const combined = baseTextRef.current
          ? `${baseTextRef.current}، ${spoken}`
          : spoken;
        setText(combined);
        setSource(BrainDumpSource.VOICE);
      }
    };

    rec.onerror = (event) => {
      setListening(false);
      if (event?.error !== 'aborted') {
        setVoiceError(mapVoiceError(event?.error ?? 'unknown'));
      }
    };

    rec.onend = () => {
      setListening(false);
    };

    recognitionRef.current = rec;
    try {
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setVoiceError('تعذر تشغيل الميكروفون الآن.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
    }
    const trimmed = text.trim();
    if (!trimmed || isSubmitting) return;
    await onSubmitDump(trimmed, source);
    baseTextRef.current = '';
    setText('');
    setSource(BrainDumpSource.TEXT);
    setVoiceError(null);
  };

  return (
    <div className="space-y-3">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-[#1A1619] border border-white/[0.09] focus-within:border-[#E12D48]/60 p-2 flex items-center gap-2 smooth-t"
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
          placeholder="فرّغ ذهنك هنا... اكتب أو احكِ أي فكرة مبعثرة وسأرتبها عنك"
          className="flex-1 bg-transparent px-3 py-2 text-sm text-[#F4EFF1] outline-none placeholder:text-[#786E73]"
        />

        {voiceSupported ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                setVoiceLang((prev) => (prev === 'ar-EG' ? 'ar-SA' : 'ar-EG'))
              }
              title="تبديل لهجة الصوت"
              className="hidden sm:inline-flex px-2 py-2 rounded-xl text-[11px] bg-white/[0.03] hover:bg-white/[0.07] text-[#9E9398]"
            >
              {voiceLang === 'ar-EG' ? 'مصري' : 'خليجي'}
            </button>
            <button
              type="button"
              onClick={toggleVoice}
              aria-label="تسجيل صوتي"
              className={`px-3 py-2 rounded-xl text-xs font-medium smooth-t flex items-center gap-1.5 ${
                listening
                  ? 'bg-[#E12D48]/25 text-[#FDA4AF] border border-[#E12D48]/50'
                  : 'bg-white/[0.04] hover:bg-white/[0.08] text-[#C8BFC3]'
              }`}
            >
              {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">
                {listening ? 'أستمع...' : 'صوت'}
              </span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setVoiceError('التسجيل الصوتي يتطلب Chrome أو Edge.')}
            title="التسجيل الصوتي يتطلب Chrome أو Edge"
            aria-label="التسجيل الصوتي غير مدعوم"
            className="px-3 py-2 rounded-xl text-xs bg-white/[0.03] text-[#7E7479] flex items-center gap-1.5"
          >
            <MicOff className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">صوت</span>
          </button>
        )}

        <button
          type="submit"
          disabled={isSubmitting || !text.trim()}
          className="crimson-cta disabled:opacity-45 disabled:pointer-events-none px-4 py-2 rounded-xl text-xs font-bold smooth-t flex items-center gap-1.5"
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
            onClick={() => setVoiceError(null)}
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
