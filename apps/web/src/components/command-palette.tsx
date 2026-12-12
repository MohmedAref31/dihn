'use client';

import {
  EnergyState,
  TaskDto,
  UnifiedSearchResultDto,
} from '@adhd-sec-brain/shared';
import {
  ArrowRightLeft,
  Battery,
  BatteryCharging,
  Flame,
  Maximize2,
  Moon,
  Search,
  Settings,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { dihnApi } from '../lib/api-client';

interface Props {
  open: boolean;
  onClose: () => void;
  onSelectTask: (task: TaskDto) => Promise<void>;
  onSelectNote: (noteId: string) => void;
  onSelectGoal: () => void;
  onSetEnergy: (energy: EnergyState) => Promise<void>;
  onToggleTunnel: () => void;
  onToggleSoundscape: () => void;
  onPickEasierTask: () => Promise<void>;
  onOpenNightBrief: () => void;
  onOpenSettings: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onSelectTask,
  onSelectNote,
  onSelectGoal,
  onSetEnergy,
  onToggleTunnel,
  onToggleSoundscape,
  onPickEasierTask,
  onOpenNightBrief,
  onOpenSettings,
}: Props) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<UnifiedSearchResultDto | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults(null);
      return;
    }
    setTimeout(() => inputRef.current?.focus(), 30);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const id = setTimeout(() => {
      void dihnApi
        .searchWorkspace(trimmed)
        .then((res) => {
          if (!cancelled) setResults(res);
        })
        .catch(() => {
          if (!cancelled) setResults(null);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [open, query]);

  if (!open) return null;

  const hasAnyResults =
    results &&
    (results.tasks.length > 0 ||
      results.memoryNotes.length > 0 ||
      results.goals.length > 0 ||
      results.brainDumps.length > 0 ||
      results.savePoints.length > 0);

  return (
    <div
      className="fixed inset-0 z-50 backdrop-blur-sm flex items-start justify-center p-4 pt-16 sm:pt-24"
      style={{ background: 'var(--modal-backdrop)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-3xl surface-panel shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-4 py-3 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث في المهام، خزنة الذاكرة، الأهداف، والتفريغات..."
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-placeholder)]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-3 space-y-4 text-xs">
          {!query.trim() ? (
            <div className="space-y-3">
              <div className="text-[11px] font-bold text-[var(--text-muted)] px-1">
                أوامر سريعة لحالتك الآن:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    void onSetEnergy(EnergyState.HEAVY);
                    onClose();
                  }}
                  className="p-2.5 rounded-xl surface-card text-start flex items-center gap-2"
                >
                  <Battery className="w-3.5 h-3.5" style={{ color: 'var(--win-text)' }} />
                  <span>طاقتي منخفضة الآن</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void onSetEnergy(EnergyState.STEADY);
                    onClose();
                  }}
                  className="p-2.5 rounded-xl surface-card text-start flex items-center gap-2"
                >
                  <BatteryCharging className="w-3.5 h-3.5" />
                  <span>إيقاع هادئ متوازن</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void onSetEnergy(EnergyState.FLOW);
                    onClose();
                  }}
                  className="p-2.5 rounded-xl surface-card text-start flex items-center gap-2"
                >
                  <Flame className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  <span>طاقة انطلاق</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void onPickEasierTask();
                    onClose();
                  }}
                  className="p-2.5 rounded-xl surface-card text-start flex items-center gap-2"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  <span>بدّل لمهمة أخف</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleTunnel();
                    onClose();
                  }}
                  className="p-2.5 rounded-xl surface-card text-start flex items-center gap-2"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>وضع النفق (التركيز الكامل)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleSoundscape();
                    onClose();
                  }}
                  className="p-2.5 rounded-xl surface-card text-start flex items-center gap-2"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>تشغيل / إيقاف الصوت المهدّئ</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenNightBrief();
                  }}
                  className="p-2.5 rounded-xl surface-card text-start flex items-center gap-2"
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>إغلاق المساء</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSettings();
                  }}
                  className="p-2.5 rounded-xl surface-card text-start flex items-center gap-2"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>إعدادات ذِهن وملف التركيز</span>
                </button>
              </div>
            </div>
          ) : loading ? (
            <div className="py-6 text-center text-[var(--text-muted)]">
              جاري البحث في ذاكرتك...
            </div>
          ) : !hasAnyResults ? (
            <div className="py-6 text-center text-[var(--text-muted)]">
              لم نعثر على نتائج مطابقة لـ «{query.trim()}».
            </div>
          ) : (
            <div className="space-y-4">
              {results.tasks.length > 0 ? (
                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-[var(--text-muted)] px-1">
                    المهام
                  </div>
                  {results.tasks.map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => {
                        void onSelectTask(task);
                        onClose();
                      }}
                      className="w-full p-2.5 rounded-xl surface-card text-start flex items-center justify-between gap-2"
                    >
                      <span className="text-[var(--text-primary)] truncate">
                        {task.title}
                      </span>
                      <span
                        className="text-[10px] px-2 py-0.5 rounded shrink-0"
                        style={{
                          background: 'var(--accent-soft)',
                          color: 'var(--accent-text)',
                        }}
                      >
                        ابدأ الآن
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}

              {results.memoryNotes.length > 0 ? (
                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-[var(--text-muted)] px-1">
                    خزنة الذاكرة
                  </div>
                  {results.memoryNotes.map((note) => (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => {
                        onSelectNote(note.id);
                        onClose();
                      }}
                      className="w-full p-2.5 rounded-xl surface-card text-start space-y-0.5"
                    >
                      <div className="text-[var(--text-primary)] truncate font-medium">
                        {note.title}
                      </div>
                      {note.body ? (
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          {note.body}
                        </div>
                      ) : null}
                    </button>
                  ))}
                </div>
              ) : null}

              {results.goals.length > 0 ? (
                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-[var(--text-muted)] px-1">
                    الأهداف
                  </div>
                  {results.goals.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        onSelectGoal();
                        onClose();
                      }}
                      className="w-full p-2.5 rounded-xl surface-card text-start text-[var(--text-primary)]"
                    >
                      {g.title}
                    </button>
                  ))}
                </div>
              ) : null}

              {results.brainDumps.length > 0 ? (
                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-[var(--text-muted)] px-1">
                    تفريغات سابقة
                  </div>
                  {results.brainDumps.map((d) => (
                    <div
                      key={d.id}
                      className="p-2.5 rounded-xl surface-card space-y-0.5"
                    >
                      <div className="text-[var(--text-primary)] line-clamp-2">
                        {d.rawText}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {d.summary}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
