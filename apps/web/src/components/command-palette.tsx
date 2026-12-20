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
import { KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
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
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults(null);
      setActiveIndex(0);
      return;
    }
    setActiveIndex(0);
    setTimeout(() => inputRef.current?.focus(), 30);
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, results]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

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

  const quickCommands = useMemo(
    () => [
      {
        id: 'energy-heavy',
        group: 'حالة الطاقة',
        label: 'طاقتي منخفضة الآن',
        icon: 'heavy' as const,
        run: () => {
          void onSetEnergy(EnergyState.HEAVY);
          onClose();
        },
      },
      {
        id: 'energy-steady',
        group: 'حالة الطاقة',
        label: 'إيقاع هادئ متوازن',
        icon: 'steady' as const,
        run: () => {
          void onSetEnergy(EnergyState.STEADY);
          onClose();
        },
      },
      {
        id: 'energy-flow',
        group: 'حالة الطاقة',
        label: 'طاقة انطلاق',
        icon: 'flow' as const,
        run: () => {
          void onSetEnergy(EnergyState.FLOW);
          onClose();
        },
      },
      {
        id: 'focus-easier',
        group: 'وضع التركيز',
        label: 'بدّل لمهمة أخف',
        icon: 'easier' as const,
        run: () => {
          void onPickEasierTask();
          onClose();
        },
      },
      {
        id: 'focus-tunnel',
        group: 'وضع التركيز',
        label: 'وضع النفق (التركيز الكامل)',
        icon: 'tunnel' as const,
        run: () => {
          onToggleTunnel();
          onClose();
        },
      },
      {
        id: 'focus-sound',
        group: 'وضع التركيز',
        label: 'تشغيل / إيقاف الصوت المهدّئ',
        icon: 'sound' as const,
        run: () => {
          onToggleSoundscape();
          onClose();
        },
      },
      {
        id: 'space-night',
        group: 'المساحة',
        label: 'إغلاق المساء',
        icon: 'night' as const,
        run: () => {
          onClose();
          onOpenNightBrief();
        },
      },
      {
        id: 'space-settings',
        group: 'المساحة',
        label: 'إعدادات ذِهن وملف التركيز',
        icon: 'settings' as const,
        run: () => {
          onClose();
          onOpenSettings();
        },
      },
    ],
    [
      onClose,
      onOpenNightBrief,
      onOpenSettings,
      onPickEasierTask,
      onSetEnergy,
      onToggleSoundscape,
      onToggleTunnel,
    ],
  );

  const navigableActions = useMemo(() => {
    if (!query.trim()) {
      return quickCommands.map((c) => c.run);
    }
    if (!results) return [];
    const actions: Array<() => void> = [];
    for (const task of results.tasks) {
      actions.push(() => {
        void onSelectTask(task);
        onClose();
      });
    }
    for (const note of results.memoryNotes) {
      actions.push(() => {
        onSelectNote(note.id);
        onClose();
      });
    }
    for (let i = 0; i < results.goals.length; i += 1) {
      actions.push(() => {
        onSelectGoal();
        onClose();
      });
    }
    return actions;
  }, [query, quickCommands, results, onSelectTask, onSelectNote, onSelectGoal, onClose]);

  if (!open) return null;

  const handleInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (navigableActions.length === 0) return;
      setActiveIndex((prev) => (prev + 1) % navigableActions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (navigableActions.length === 0) return;
      setActiveIndex(
        (prev) => (prev - 1 + navigableActions.length) % navigableActions.length,
      );
    } else if (e.key === 'Enter') {
      const action = navigableActions[activeIndex];
      if (action) {
        e.preventDefault();
        action();
      }
    }
  };

  const hasAnyResults =
    results &&
    (results.tasks.length > 0 ||
      results.memoryNotes.length > 0 ||
      results.goals.length > 0 ||
      results.brainDumps.length > 0 ||
      results.savePoints.length > 0);

  const renderCommandIcon = (
    icon: (typeof quickCommands)[number]['icon'],
  ) => {
    switch (icon) {
      case 'heavy':
        return <Battery className="w-4 h-4 shrink-0" style={{ color: 'var(--win-text)' }} />;
      case 'steady':
        return <BatteryCharging className="w-4 h-4 shrink-0" />;
      case 'flow':
        return <Flame className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />;
      case 'easier':
        return <ArrowRightLeft className="w-4 h-4 shrink-0" />;
      case 'tunnel':
        return <Maximize2 className="w-4 h-4 shrink-0" />;
      case 'sound':
        return <Volume2 className="w-4 h-4 shrink-0" />;
      case 'night':
        return <Moon className="w-4 h-4 shrink-0" />;
      case 'settings':
      default:
        return <Settings className="w-4 h-4 shrink-0" />;
    }
  };

  const commandGroups = ['حالة الطاقة', 'وضع التركيز', 'المساحة'] as const;

  let runningResultIdx = 0;

  return (
    <div
      className="fixed inset-0 z-50 backdrop-blur-sm flex items-start justify-center p-4 pt-16 sm:pt-24"
      style={{ background: 'var(--modal-backdrop)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="البحث والأوامر السريعة"
        className="modal-in w-full max-w-xl rounded-3xl surface-panel shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-4 py-3 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            aria-label="البحث في المهام وخزنة الذاكرة والأهداف"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="ابحث في المهام، خزنة الذاكرة، الأهداف، والتفريغات..."
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-placeholder)] rounded-lg px-1 py-0.5"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-h-[34px] min-w-[34px] flex items-center justify-center p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-3 space-y-4 text-xs">
          {!query.trim() ? (
            <div className="space-y-3.5">
              {commandGroups.map((group) => {
                const items = quickCommands.filter((c) => c.group === group);
                return (
                  <div key={group} className="space-y-1.5">
                    <div className="text-xs font-bold text-[var(--text-muted)] px-1">
                      {group}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {items.map((item) => {
                        const idx = quickCommands.findIndex((c) => c.id === item.id);
                        const isActive = idx === activeIndex;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={item.run}
                            className="min-h-[40px] p-2.5 rounded-xl border text-start flex items-center gap-2 smooth-t"
                            style={{
                              background: isActive ? 'var(--accent-soft)' : 'var(--bg-card)',
                              borderColor: isActive
                                ? 'var(--accent-border)'
                                : 'var(--border-subtle)',
                              color: isActive
                                ? 'var(--text-primary)'
                                : 'var(--text-secondary)',
                            }}
                          >
                            {renderCommandIcon(item.icon)}
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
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
                  <div className="text-xs font-bold text-[var(--text-muted)] px-1">
                    المهام
                  </div>
                  {results.tasks.map((task) => {
                    const idx = runningResultIdx++;
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={task.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => {
                          void onSelectTask(task);
                          onClose();
                        }}
                        className="w-full min-h-[40px] p-2.5 rounded-xl border text-start flex items-center justify-between gap-2 smooth-t"
                        style={{
                          background: isActive ? 'var(--accent-soft)' : 'var(--bg-card)',
                          borderColor: isActive
                            ? 'var(--accent-border)'
                            : 'var(--border-subtle)',
                        }}
                      >
                        <span className="text-[var(--text-primary)] truncate">
                          {task.title}
                        </span>
                        <span
                          className="text-xs px-2 py-0.5 rounded shrink-0"
                          style={{
                            background: 'var(--accent-soft)',
                            color: 'var(--accent-text)',
                          }}
                        >
                          ابدأ الآن
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {results.memoryNotes.length > 0 ? (
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[var(--text-muted)] px-1">
                    خزنة الذاكرة
                  </div>
                  {results.memoryNotes.map((note) => {
                    const idx = runningResultIdx++;
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={note.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => {
                          onSelectNote(note.id);
                          onClose();
                        }}
                        className="w-full min-h-[40px] p-2.5 rounded-xl border text-start space-y-0.5 smooth-t"
                        style={{
                          background: isActive ? 'var(--accent-soft)' : 'var(--bg-card)',
                          borderColor: isActive
                            ? 'var(--accent-border)'
                            : 'var(--border-subtle)',
                        }}
                      >
                        <div className="text-[var(--text-primary)] truncate font-medium">
                          {note.title}
                        </div>
                        {note.body ? (
                          <div className="text-xs text-[var(--text-muted)] truncate">
                            {note.body}
                          </div>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {results.goals.length > 0 ? (
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[var(--text-muted)] px-1">
                    الأهداف
                  </div>
                  {results.goals.map((g) => {
                    const idx = runningResultIdx++;
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => {
                          onSelectGoal();
                          onClose();
                        }}
                        className="w-full min-h-[40px] p-2.5 rounded-xl border text-start text-[var(--text-primary)] smooth-t"
                        style={{
                          background: isActive ? 'var(--accent-soft)' : 'var(--bg-card)',
                          borderColor: isActive
                            ? 'var(--accent-border)'
                            : 'var(--border-subtle)',
                        }}
                      >
                        {g.title}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {results.brainDumps.length > 0 ? (
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[var(--text-muted)] px-1">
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
                      <div className="text-xs text-[var(--text-muted)]">
                        {d.summary}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          )}
        </div>

        <div className="px-4 py-2 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)] flex items-center justify-between gap-2">
          <span>↑↓ للتنقل • Enter للتنفيذ • Esc للإغلاق</span>
          <span className="hidden sm:inline font-mono">Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}
