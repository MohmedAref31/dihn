'use client';

import {
  CockpitBoardDto,
  GoalDto,
  GoalHorizon,
  MemoryNoteDto,
  MemoryNoteKind,
  RecurrenceCadence,
  TaskBucket,
  TaskDto,
  TaskEnergyCost,
  WorkweekPreset,
} from '@adhd-sec-brain/shared';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Pin,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { isTempId } from '../lib/optimistic-workspace-engine';
import { ItemActionsMenu } from './item-actions-menu';

export type RailTab = 'plan' | 'vault';

interface Props {
  board: CockpitBoardDto;
  dimmed: boolean;
  activeTab: RailTab;
  highlightedNoteId: string | null;
  onTabChange: (tab: RailTab) => void;
  onPromoteTaskToNow: (task: TaskDto) => Promise<void>;
  onPullLaterToToday: (task: TaskDto, swapTaskId?: string) => Promise<void>;
  onUndoDoneTask: (task: TaskDto) => Promise<void>;
  onParkNote: (payload: {
    title: string;
    body?: string | null;
    url?: string | null;
    goalId?: string | null;
  }) => Promise<void>;
  onUpdateNote: (
    noteId: string,
    payload: {
      title?: string;
      body?: string | null;
      url?: string | null;
      goalId?: string | null;
      isPinned?: boolean;
    },
  ) => Promise<void>;
  onPromoteCapture: (captureId: string) => Promise<void>;
  onDeleteCapture: (captureId: string) => Promise<void>;
  onCreateGoal: (title: string, horizon: GoalHorizon, targetAt?: string | null) => Promise<void>;
  onGoalNextStep: (goalId: string) => Promise<void>;
  onSwapGoalToSpotlight: (pausedGoalId: string, spotlightGoalId?: string) => Promise<void>;
  onCompleteGoal: (goalId: string) => Promise<void>;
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
  onUpdateGoal: (
    goalId: string,
    payload: { title: string; horizon: GoalHorizon; targetAt?: string | null },
  ) => Promise<void>;
  onDeleteGoal: (goalId: string) => Promise<void>;
  onCreateRecurringStep: (
    goalId: string,
    title: string,
    cadence: RecurrenceCadence,
  ) => Promise<void>;
  onToggleRecurringStep: (
    goalId: string,
    stepId: string,
    isActive: boolean,
  ) => Promise<void>;
  onDeleteRecurringStep: (goalId: string, stepId: string) => Promise<void>;
}

const ENERGY_BADGE: Record<TaskEnergyCost, string> = {
  [TaskEnergyCost.LOW]: 'خفيفة',
  [TaskEnergyCost.MEDIUM]: 'متوسطة',
  [TaskEnergyCost.HIGH]: 'عميقة',
};

const NOTE_KIND_LABEL: Record<MemoryNoteKind, string> = {
  [MemoryNoteKind.IDEA]: 'فكرة',
  [MemoryNoteKind.NOTE]: 'مذكرة',
  [MemoryNoteKind.LINK]: 'رابط',
  [MemoryNoteKind.DISTRACTION]: 'تشتّت',
};

function toLocalDateTimeInputValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

export function SafetyRail({
  board,
  dimmed,
  activeTab,
  highlightedNoteId,
  onTabChange,
  onPromoteTaskToNow,
  onPullLaterToToday,
  onUndoDoneTask,
  onParkNote,
  onUpdateNote,
  onPromoteCapture,
  onDeleteCapture,
  onCreateGoal,
  onGoalNextStep,
  onSwapGoalToSpotlight,
  onCompleteGoal,
  onUpdateTask,
  onDeleteTask,
  onUpdateGoal,
  onDeleteGoal,
  onCreateRecurringStep,
  onToggleRecurringStep,
  onDeleteRecurringStep,
}: Props) {
  const [goalFormOpen, setGoalFormOpen] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalHorizon, setGoalHorizon] = useState<GoalHorizon>(GoalHorizon.LONG);
  const [goalTarget, setGoalTarget] = useState('');
  const [busyGoalId, setBusyGoalId] = useState<string | null>(null);
  const [swapTargetForTask, setSwapTargetForTask] = useState<string | null>(null);
  const [swapTargetForGoal, setSwapTargetForGoal] = useState<string | null>(null);

  const [winsOpen, setWinsOpen] = useState(false);
  const [laterOpen, setLaterOpen] = useState(false);
  const [laterLowEnergyOnly, setLaterLowEnergyOnly] = useState(false);

  // Recurring step form
  const [openRecurringGoalId, setOpenRecurringGoalId] = useState<string | null>(null);
  const [recurringTitle, setRecurringTitle] = useState('');
  const [recurringCadence, setRecurringCadence] = useState<RecurrenceCadence>(
    RecurrenceCadence.DAILY,
  );
  const [busyRecurringId, setBusyRecurringId] = useState<string | null>(null);

  // Task inline edit/delete
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTaskTitle, setEditTaskTitle] = useState('');
  const [editTaskEntryStep, setEditTaskEntryStep] = useState('');
  const [editTaskMinutes, setEditTaskMinutes] = useState('5');
  const [editTaskEnergy, setEditTaskEnergy] = useState<TaskEnergyCost>(TaskEnergyCost.MEDIUM);
  const [editTaskGoalId, setEditTaskGoalId] = useState('');
  const [editTaskDueAt, setEditTaskDueAt] = useState('');
  const [confirmDeleteTaskId, setConfirmDeleteTaskId] = useState<string | null>(null);
  const [busyTaskActionId, setBusyTaskActionId] = useState<string | null>(null);

  // Goal inline edit/delete
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editGoalTitle, setEditGoalTitle] = useState('');
  const [editGoalHorizon, setEditGoalHorizon] = useState<GoalHorizon>(GoalHorizon.LONG);
  const [editGoalTarget, setEditGoalTarget] = useState('');
  const [confirmDeleteGoalId, setConfirmDeleteGoalId] = useState<string | null>(null);
  const [busyGoalActionId, setBusyGoalActionId] = useState<string | null>(null);

  // Memory Vault state
  const [vaultFilter, setVaultFilter] = useState<
    'ALL' | MemoryNoteKind | 'DUMPS'
  >('ALL');
  const [vaultSearch, setVaultSearch] = useState('');
  const [newNoteOpen, setNewNoteOpen] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteUrl, setNoteUrl] = useState('');
  const [noteGoalId, setNoteGoalId] = useState('');
  const [noteBusy, setNoteBusy] = useState(false);

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editNoteTitle, setEditNoteTitle] = useState('');
  const [editNoteBody, setEditNoteBody] = useState('');
  const [editNoteUrl, setEditNoteUrl] = useState('');
  const [editNoteGoalId, setEditNoteGoalId] = useState('');

  const allGoals = useMemo(
    () => [...board.goals.spotlight, ...board.goals.paused],
    [board.goals.spotlight, board.goals.paused],
  );

  const workweekDaysLabel =
    board.focusProfile.workweekPreset === WorkweekPreset.MON_FRI
      ? 'الإثنين إلى الجمعة'
      : 'الأحد إلى الخميس';

  const visibleLater = useMemo(() => {
    if (!laterLowEnergyOnly) return board.later;
    return board.later.filter((t) => t.energyCost === TaskEnergyCost.LOW);
  }, [board.later, laterLowEnergyOnly]);

  const filteredNotes = useMemo(() => {
    if (vaultFilter === 'DUMPS') return [];
    const q = vaultSearch.trim().toLowerCase();
    return board.memoryNotes.filter((n) => {
      if (vaultFilter !== 'ALL' && n.kind !== vaultFilter) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        (n.body ?? '').toLowerCase().includes(q) ||
        (n.url ?? '').toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q)) ||
        (n.goalTitle ?? '').toLowerCase().includes(q)
      );
    });
  }, [board.memoryNotes, vaultFilter, vaultSearch]);

  const filteredDumps = useMemo(() => {
    const q = vaultSearch.trim().toLowerCase();
    if (!q) return board.recentDumps;
    return board.recentDumps.filter(
      (d) =>
        d.rawText.toLowerCase().includes(q) ||
        d.summary.toLowerCase().includes(q),
    );
  }, [board.recentDumps, vaultSearch]);

  const handleCreateGoalSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    const targetIso =
      goalHorizon === GoalHorizon.SHORT && goalTarget
        ? new Date(goalTarget).toISOString()
        : null;
    await onCreateGoal(goalTitle.trim(), goalHorizon, targetIso);
    setGoalTitle('');
    setGoalTarget('');
    setGoalFormOpen(false);
  };

  const handleGoalNext = async (goal: GoalDto) => {
    setBusyGoalId(goal.id);
    try {
      await onGoalNextStep(goal.id);
    } finally {
      setBusyGoalId(null);
    }
  };

  const handleCreateRecurringSubmit = async (e: FormEvent, goalId: string) => {
    e.preventDefault();
    const trimmed = recurringTitle.trim();
    if (!trimmed) return;
    setBusyRecurringId(goalId);
    try {
      await onCreateRecurringStep(goalId, trimmed, recurringCadence);
      setRecurringTitle('');
      setRecurringCadence(RecurrenceCadence.DAILY);
      setOpenRecurringGoalId(null);
    } finally {
      setBusyRecurringId(null);
    }
  };

  const startEditingTask = (task: TaskDto) => {
    setConfirmDeleteTaskId(null);
    if (editingTaskId === task.id) {
      setEditingTaskId(null);
      return;
    }
    setEditingTaskId(task.id);
    setEditTaskTitle(task.title);
    setEditTaskEntryStep(task.entryStep);
    setEditTaskMinutes(String(task.estimatedMinutes));
    setEditTaskEnergy(task.energyCost);
    setEditTaskGoalId(task.goalId ?? '');
    setEditTaskDueAt(toLocalDateTimeInputValue(task.dueAt));
  };

  const submitTaskEdit = async (e: FormEvent, taskId: string) => {
    e.preventDefault();
    const title = editTaskTitle.trim();
    const entryStep = editTaskEntryStep.trim();
    if (!title || !entryStep) return;
    const parsedMin = Math.min(240, Math.max(1, Number(editTaskMinutes) || 5));
    setBusyTaskActionId(taskId);
    try {
      await onUpdateTask(taskId, {
        title,
        entryStep,
        estimatedMinutes: parsedMin,
        energyCost: editTaskEnergy,
        goalId: editTaskGoalId ? editTaskGoalId : null,
        dueAt: editTaskDueAt ? new Date(editTaskDueAt).toISOString() : null,
      });
      setEditingTaskId(null);
    } finally {
      setBusyTaskActionId(null);
    }
  };

  const renderTaskInlineControls = (task: TaskDto) => {
    if (confirmDeleteTaskId === task.id) {
      return (
        <div role="alert" className="mt-2 pt-2 border-t border-[var(--danger-border)] flex items-center justify-between gap-2 text-xs">
          <span style={{ color: 'var(--danger-text)' }}>حذف هذه المهمة نهائياً؟</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={busyTaskActionId === task.id}
              onClick={async () => {
                setBusyTaskActionId(task.id);
                try {
                  await onDeleteTask(task.id);
                  setConfirmDeleteTaskId(null);
                } finally {
                  setBusyTaskActionId(null);
                }
              }}
              className="min-h-[32px] px-2.5 py-1 rounded-lg cta-danger font-semibold disabled:opacity-50"
            >
              تأكيد
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteTaskId(null)}
              className="min-h-[32px] px-2.5 py-1 rounded-lg surface-card text-[var(--text-secondary)]"
            >
              إلغاء
            </button>
          </div>
        </div>
      );
    }

    if (editingTaskId !== task.id) return null;

    return (
      <form
        onSubmit={(e) => submitTaskEdit(e, task.id)}
        className="mt-2 pt-2 border-t border-[var(--border-subtle)] space-y-2"
      >
        <input
          type="text"
          aria-label="عنوان المهمة"
          value={editTaskTitle}
          onChange={(e) => setEditTaskTitle(e.target.value)}
          placeholder="عنوان المهمة"
          className="w-full surface-input rounded-lg px-2.5 py-1.5 text-xs"
        />
        <input
          type="text"
          aria-label="خطوة البداية"
          value={editTaskEntryStep}
          onChange={(e) => setEditTaskEntryStep(e.target.value)}
          placeholder="خطوة البداية (دقيقتان)"
          className="w-full surface-input rounded-lg px-2.5 py-1.5 text-xs"
        />
        <div className="grid grid-cols-2 gap-1.5 text-xs">
          <input
            type="number"
            aria-label="المدة بالدقائق"
            min={1}
            max={240}
            value={editTaskMinutes}
            onChange={(e) => setEditTaskMinutes(e.target.value)}
            className="surface-input rounded-lg px-2 py-1 text-xs tabular-nums"
          />
          <select
            aria-label="مستوى الطاقة"
            value={editTaskEnergy}
            onChange={(e) => setEditTaskEnergy(e.target.value as TaskEnergyCost)}
            className="surface-input rounded-lg px-2 py-1 text-xs"
          >
            <option value={TaskEnergyCost.LOW}>طاقة خفيفة</option>
            <option value={TaskEnergyCost.MEDIUM}>طاقة متوسطة</option>
            <option value={TaskEnergyCost.HIGH}>طاقة عميقة</option>
          </select>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
          <select
            aria-label="الهدف المرتبط"
            value={editTaskGoalId}
            onChange={(e) => setEditTaskGoalId(e.target.value)}
            className="surface-input rounded-lg px-2 py-1 text-xs"
          >
            <option value="">بدون هدف</option>
            {allGoals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
          <input
            type="datetime-local"
            aria-label="الموعد النهائي"
            value={editTaskDueAt}
            onChange={(e) => setEditTaskDueAt(e.target.value)}
            className="surface-input rounded-lg px-2 py-1 text-xs"
          />
        </div>
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => setEditingTaskId(null)}
            className="min-h-[34px] text-xs px-2.5 py-1 rounded-lg surface-card text-[var(--text-secondary)]"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={
              busyTaskActionId === task.id ||
              !editTaskTitle.trim() ||
              !editTaskEntryStep.trim()
            }
            className="min-h-[34px] text-xs px-2.5 py-1 rounded-lg cta-primary font-medium disabled:opacity-50"
          >
            حفظ
          </button>
        </div>
      </form>
    );
  };

  const startEditingGoal = (goal: GoalDto) => {
    setConfirmDeleteGoalId(null);
    if (editingGoalId === goal.id) {
      setEditingGoalId(null);
      return;
    }
    setEditingGoalId(goal.id);
    setEditGoalTitle(goal.title);
    setEditGoalHorizon(goal.horizon);
    setEditGoalTarget(toLocalDateTimeInputValue(goal.targetAt));
  };

  const renderGoalEditAndDeleteControls = (goal: GoalDto) => {
    if (confirmDeleteGoalId === goal.id) {
      return (
        <div role="alert" className="mt-2 pt-2 border-t border-[var(--danger-border)] flex items-center justify-between gap-2 text-xs">
          <span style={{ color: 'var(--danger-text)' }}>حذف هذا الهدف؟ (ستبقى مهامه لك)</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={busyGoalActionId === goal.id}
              onClick={async () => {
                setBusyGoalActionId(goal.id);
                try {
                  await onDeleteGoal(goal.id);
                  setConfirmDeleteGoalId(null);
                } finally {
                  setBusyGoalActionId(null);
                }
              }}
              className="min-h-[32px] px-2.5 py-1 rounded-lg cta-danger font-semibold disabled:opacity-50"
            >
              تأكيد
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteGoalId(null)}
              className="min-h-[32px] px-2.5 py-1 rounded-lg surface-card text-[var(--text-secondary)]"
            >
              إلغاء
            </button>
          </div>
        </div>
      );
    }

    if (editingGoalId !== goal.id) return null;

    return (
      <form
        onSubmit={async (e: FormEvent) => {
          e.preventDefault();
          const title = editGoalTitle.trim();
          if (!title) return;
          const targetIso =
            editGoalHorizon === GoalHorizon.SHORT && editGoalTarget
              ? new Date(editGoalTarget).toISOString()
              : null;
          setBusyGoalActionId(goal.id);
          try {
            await onUpdateGoal(goal.id, {
              title,
              horizon: editGoalHorizon,
              targetAt: targetIso,
            });
            setEditingGoalId(null);
          } finally {
            setBusyGoalActionId(null);
          }
        }}
        className="mt-2 pt-2 border-t border-[var(--border-subtle)] space-y-2"
      >
        <input
          type="text"
          aria-label="عنوان الهدف"
          value={editGoalTitle}
          onChange={(e) => setEditGoalTitle(e.target.value)}
          placeholder="عنوان الهدف"
          className="w-full surface-input rounded-lg px-2.5 py-1.5 text-xs"
        />
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setEditGoalHorizon(GoalHorizon.LONG)}
            className="px-2 py-0.5 rounded border"
            style={{
              borderColor:
                editGoalHorizon === GoalHorizon.LONG
                  ? 'var(--accent-border)'
                  : 'var(--border-subtle)',
              background:
                editGoalHorizon === GoalHorizon.LONG
                  ? 'var(--accent-soft)'
                  : 'transparent',
              color:
                editGoalHorizon === GoalHorizon.LONG
                  ? 'var(--accent-text)'
                  : 'var(--text-muted)',
            }}
          >
            ممتد
          </button>
          <button
            type="button"
            onClick={() => setEditGoalHorizon(GoalHorizon.SHORT)}
            className="px-2 py-0.5 rounded border"
            style={{
              borderColor:
                editGoalHorizon === GoalHorizon.SHORT
                  ? 'var(--accent-border)'
                  : 'var(--border-subtle)',
              background:
                editGoalHorizon === GoalHorizon.SHORT
                  ? 'var(--accent-soft)'
                  : 'transparent',
              color:
                editGoalHorizon === GoalHorizon.SHORT
                  ? 'var(--accent-text)'
                  : 'var(--text-muted)',
            }}
          >
            قصير
          </button>
          {editGoalHorizon === GoalHorizon.SHORT ? (
            <input
              type="datetime-local"
              value={editGoalTarget}
              onChange={(e) => setEditGoalTarget(e.target.value)}
              className="surface-input rounded px-2 py-0.5 text-[11px]"
            />
          ) : null}
        </div>
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => setEditingGoalId(null)}
            className="text-[11px] px-2.5 py-1 rounded-lg surface-card text-[var(--text-secondary)]"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={busyGoalActionId === goal.id || !editGoalTitle.trim()}
            className="text-[11px] px-2.5 py-1 rounded-lg cta-primary font-medium disabled:opacity-50"
          >
            حفظ
          </button>
        </div>
      </form>
    );
  };

  const renderNoteCard = (note: MemoryNoteDto) => {
    let hostLabel: string | null = null;
    if (note.url) {
      try {
        hostLabel = new URL(note.url).hostname.replace(/^www\./, '');
      } catch {
        hostLabel = note.url;
      }
    }

    const isHighlighted = highlightedNoteId === note.id;
    const isEditing = editingNoteId === note.id;

    return (
      <div
        key={note.id}
        className="p-3 rounded-2xl surface-card space-y-2 smooth-t"
        style={
          isHighlighted
            ? { borderColor: 'var(--accent-border)', background: 'var(--accent-soft)' }
            : undefined
        }
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {note.isPinned ? (
                <Pin className="w-3 h-3 shrink-0" style={{ color: 'var(--accent-text)' }} />
              ) : null}
              <span className="text-xs px-1.5 py-0.5 rounded surface-input text-[var(--text-muted)]">
                {NOTE_KIND_LABEL[note.kind]}
              </span>
              {note.goalTitle ? (
                <span
                  className="text-xs px-1.5 py-0.5 rounded"
                  style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  {note.goalTitle}
                </span>
              ) : null}
              {note.linkedTaskId ? (
                <span
                  className="text-xs px-1.5 py-0.5 rounded"
                  style={{ background: 'var(--win-soft)', color: 'var(--win-text)' }}
                >
                  مرتبط بمهمة{note.linkedTaskTitle ? `: ${note.linkedTaskTitle}` : ''}
                </span>
              ) : null}
            </div>
            <div className="text-sm font-medium text-[var(--text-primary)] leading-snug">
              {note.title}
            </div>
            {note.body ? (
              <p className="text-xs text-[var(--text-secondary)] whitespace-pre-line leading-relaxed">
                {note.body}
              </p>
            ) : null}
            {note.url && hostLabel ? (
              <a
                href={note.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs hover:underline"
                style={{ color: 'var(--win-text)' }}
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span dir="ltr" className="truncate max-w-[210px]">
                  {hostLabel}
                </span>
              </a>
            ) : null}
            {note.tags.length > 0 ? (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {note.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-xs px-1.5 py-0.5 rounded-md surface-input text-[var(--text-muted)]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={isTempId(note.id)}
              title={note.isPinned ? 'إلغاء التثبيت' : 'تثبيت بالأعلى'}
              aria-label={note.isPinned ? 'إلغاء التثبيت' : 'تثبيت بالأعلى'}
              onClick={() => void onUpdateNote(note.id, { isPinned: !note.isPinned })}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] disabled:opacity-40"
            >
              <Pin className="w-3.5 h-3.5" />
            </button>
            <ItemActionsMenu
              ariaLabel="خيارات المذكرة"
              disabled={isTempId(note.id)}
              onEdit={() => {
                if (isEditing) {
                  setEditingNoteId(null);
                } else {
                  setEditingNoteId(note.id);
                  setEditNoteTitle(note.title);
                  setEditNoteBody(note.body ?? '');
                  setEditNoteUrl(note.url ?? '');
                  setEditNoteGoalId(note.goalId ?? '');
                }
              }}
              onDelete={() => void onDeleteCapture(note.id)}
            />
          </div>
        </div>

        {!note.linkedTaskId ? (
          <div className="flex justify-end">
            <button
              type="button"
              disabled={isTempId(note.id)}
              onClick={() => void onPromoteCapture(note.id)}
              className="min-h-[34px] text-xs px-2.5 py-1 rounded-lg surface-input hover:border-[var(--accent-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40"
            >
              حوّل لمهمة (تبقى المذكرة محفوظة)
            </button>
          </div>
        ) : null}

        {isEditing ? (
          <form
            onSubmit={async (e: FormEvent) => {
              e.preventDefault();
              if (!editNoteTitle.trim()) return;
              await onUpdateNote(note.id, {
                title: editNoteTitle.trim(),
                body: editNoteBody.trim() || null,
                url: editNoteUrl.trim() || null,
                goalId: editNoteGoalId || null,
              });
              setEditingNoteId(null);
            }}
            className="pt-2 border-t border-[var(--border-subtle)] space-y-2"
          >
            <input
              type="text"
              aria-label="عنوان المذكرة"
              value={editNoteTitle}
              onChange={(e) => setEditNoteTitle(e.target.value)}
              className="w-full surface-input rounded-lg px-2.5 py-1.5 text-xs"
            />
            <textarea
              rows={2}
              aria-label="تفاصيل المذكرة"
              value={editNoteBody}
              onChange={(e) => setEditNoteBody(e.target.value)}
              placeholder="تفاصيل إضافية اختيارية..."
              className="w-full surface-input rounded-lg px-2.5 py-1.5 text-xs resize-none"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              <input
                type="url"
                aria-label="رابط المذكرة"
                dir="ltr"
                value={editNoteUrl}
                onChange={(e) => setEditNoteUrl(e.target.value)}
                placeholder="https://..."
                className="surface-input rounded-lg px-2.5 py-1 text-xs"
              />
              <select
                aria-label="ربط المذكرة بهدف"
                value={editNoteGoalId}
                onChange={(e) => setEditNoteGoalId(e.target.value)}
                className="surface-input rounded-lg px-2 py-1 text-xs"
              >
                <option value="">بدون هدف</option>
                {allGoals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setEditingNoteId(null)}
                className="text-[11px] px-2.5 py-1 rounded-lg surface-card text-[var(--text-secondary)]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="text-[11px] px-2.5 py-1 rounded-lg cta-primary font-semibold"
              >
                حفظ
              </button>
            </div>
          </form>
        ) : null}
      </div>
    );
  };

  return (
    <aside
      className={`surface-rail rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-4 sm:space-y-5 smooth-t ${
        dimmed ? 'opacity-45 hover:opacity-100' : 'opacity-100'
      }`}
    >
      {/* Clean 2-Space Segmented Navigation */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl surface-card">
        <button
          type="button"
          onClick={() => onTabChange('plan')}
          className="px-3 py-2 rounded-xl text-xs font-bold smooth-t text-center"
          style={{
            background: activeTab === 'plan' ? 'var(--accent-soft)' : 'transparent',
            color: activeTab === 'plan' ? 'var(--accent-text)' : 'var(--text-muted)',
          }}
        >
          خطتي وأهدافي ({board.focusCapCount}/{board.focusCapMax})
        </button>
        <button
          type="button"
          onClick={() => onTabChange('vault')}
          className="px-3 py-2 rounded-xl text-xs font-bold smooth-t text-center"
          style={{
            background: activeTab === 'vault' ? 'var(--accent-soft)' : 'transparent',
            color: activeTab === 'vault' ? 'var(--accent-text)' : 'var(--text-muted)',
          }}
        >
          خزنة الذاكرة ({board.memoryNotes.length})
        </button>
      </div>

      {/* SPACE 2: Plan & Goals (Today Queue + Win Log + Spotlight Goals + Later) */}
      {activeTab === 'plan' ? (
        <div className="space-y-5">
          {/* Today Queue */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[var(--text-primary)]">
                التالي اليوم ({board.todayQueue.length})
              </span>
              <span className="text-xs text-[var(--text-muted)]">
                حد اليوم: {board.focusCapCount}/{board.focusCapMax}
              </span>
            </div>

            {board.todayQueue.length === 0 ? (
              <div className="py-4 px-3 text-center text-xs text-[var(--text-muted)]">
                القائمة فارغة. اسحب مهمة من «لاحقاً» أو أضف جديدة.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {board.todayQueue.map((task) => (
                  <div
                    key={task.id}
                    className="py-2.5 px-2 hover:bg-[var(--bg-card)] rounded-xl transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ background: 'var(--accent)' }}
                        />
                        <div className="min-w-0">
                          <div className="text-sm text-[var(--text-primary)] truncate flex items-center gap-1.5">
                            <span className="truncate">{task.title}</span>
                            {task.isRecurring ? (
                              <span
                                className="shrink-0 text-xs px-1.5 py-0.5 rounded-full"
                                style={{ color: 'var(--accent-text)' }}
                              >
                                ↻
                              </span>
                            ) : null}
                          </div>
                          <div className="text-xs text-[var(--text-muted)]">
                            {task.estimatedMinutes} د • {ENERGY_BADGE[task.energyCost]}
                            {task.goalTitle ? ` • ${task.goalTitle}` : ''}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={isTempId(task.id)}
                          onClick={() => void onPromoteTaskToNow(task)}
                          className="pressable min-h-[36px] text-xs px-2.5 py-1.5 rounded-lg surface-input hover:border-[var(--accent-border)] hover:-translate-y-0.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] smooth-t disabled:opacity-40"
                        >
                          الآن
                        </button>
                        <ItemActionsMenu
                          ariaLabel="خيارات المهمة"
                          disabled={isTempId(task.id)}
                          onEdit={() => startEditingTask(task)}
                          onDelete={() => {
                            setEditingTaskId(null);
                            setConfirmDeleteTaskId((prev) =>
                              prev === task.id ? null : task.id,
                            );
                          }}
                        />
                      </div>
                    </div>
                    {renderTaskInlineControls(task)}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Win Log (Today's Completed Tasks — Never Hide Wins!) */}
          {board.doneToday.length > 0 ? (
            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
              <button
                type="button"
                onClick={() => setWinsOpen((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-bold"
                style={{ color: 'var(--win-text)' }}
              >
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>إنجازات اليوم ({board.doneToday.length})</span>
                </span>
                {winsOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {winsOpen ? (
                <div className="panel-in divide-y divide-[var(--border-subtle)]">
                  {board.doneToday.slice(0, 6).map((win) => (
                    <div
                      key={win.id}
                      className="flex items-center justify-between gap-2 px-2 py-2 text-xs hover:bg-[var(--win-soft)] rounded-xl transition-colors"
                    >
                      <span className="text-[var(--text-primary)] truncate">
                        ✓ {win.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => void onUndoDoneTask(win)}
                        className="min-h-[34px] px-2 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
                      >
                        تراجع
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Spotlight Goals */}
          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--text-primary)]">
                الأهداف النشطة ({board.goals.spotlight.length}/{board.spotlightGoalsCapMax})
              </span>
              <button
                type="button"
                onClick={() => setGoalFormOpen((v) => !v)}
                className="min-h-[36px] text-xs px-2.5 py-1.5 rounded-lg surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>هدف جديد</span>
              </button>
            </div>

            {goalFormOpen ? (
              <form
                onSubmit={handleCreateGoalSubmit}
                className="panel-in p-3 rounded-2xl surface-card space-y-2"
              >
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    aria-label="عنوان الهدف الجديد"
                    value={goalTitle}
                    onChange={(e) => setGoalTitle(e.target.value)}
                    placeholder="أضف هدفاً (مثل: تعلم الإنجليزية / قراءة كتاب)"
                    className="flex-1 surface-input rounded-xl px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={!goalTitle.trim()}
                    className="min-h-[36px] px-3 py-2 rounded-xl cta-tonal disabled:opacity-40 text-xs font-bold shrink-0"
                  >
                    إضافة
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setGoalHorizon(GoalHorizon.LONG)}
                    className="px-2.5 py-1 rounded-lg border"
                    style={{
                      borderColor:
                        goalHorizon === GoalHorizon.LONG
                          ? 'var(--accent-border)'
                          : 'var(--border-subtle)',
                      background:
                        goalHorizon === GoalHorizon.LONG
                          ? 'var(--accent-soft)'
                          : 'transparent',
                      color:
                        goalHorizon === GoalHorizon.LONG
                          ? 'var(--accent-text)'
                          : 'var(--text-muted)',
                    }}
                  >
                    ممتد
                  </button>
                  <button
                    type="button"
                    onClick={() => setGoalHorizon(GoalHorizon.SHORT)}
                    className="px-2.5 py-1 rounded-lg border"
                    style={{
                      borderColor:
                        goalHorizon === GoalHorizon.SHORT
                          ? 'var(--accent-border)'
                          : 'var(--border-subtle)',
                      background:
                        goalHorizon === GoalHorizon.SHORT
                          ? 'var(--accent-soft)'
                          : 'transparent',
                      color:
                        goalHorizon === GoalHorizon.SHORT
                          ? 'var(--accent-text)'
                          : 'var(--text-muted)',
                    }}
                  >
                    قصير
                  </button>
                  {goalHorizon === GoalHorizon.SHORT ? (
                    <input
                      type="datetime-local"
                      value={goalTarget}
                      onChange={(e) => setGoalTarget(e.target.value)}
                      className="surface-input rounded-lg px-2 py-1 text-[11px]"
                    />
                  ) : null}
                </div>
              </form>
            ) : null}

            {board.goals.spotlight.length === 0 ? (
              <div className="py-4 text-center space-y-2 text-xs text-[var(--text-muted)]">
                <div>لا توجد أهداف نشطة بعد.</div>
                <button
                  type="button"
                  onClick={() => setGoalFormOpen(true)}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl cta-tonal text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>أضف أول هدف</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {board.goals.spotlight.map((g) => (
                  <div
                    key={g.id}
                    className="p-3 rounded-2xl surface-card space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-[var(--text-primary)]">
                          {g.title}
                        </div>
                        <div className="text-xs text-[var(--text-muted)]">
                          {g.horizon === GoalHorizon.LONG ? 'هدف ممتد' : 'هدف قصير'} •{' '}
                          {g.completedStepsCount} خطوات منجزة
                          {g.linkedNotesCount > 0 ? ` • ${g.linkedNotesCount} مذكرات` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={isTempId(g.id)}
                          onClick={() => void onCompleteGoal(g.id)}
                          className="min-h-[36px] text-xs px-2 py-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--win-text)] disabled:opacity-40"
                        >
                          اكتمل ✓
                        </button>
                        <ItemActionsMenu
                          ariaLabel="خيارات الهدف"
                          disabled={isTempId(g.id)}
                          onEdit={() => startEditingGoal(g)}
                          onDelete={() => {
                            setEditingGoalId(null);
                            setConfirmDeleteGoalId((prev) =>
                              prev === g.id ? null : g.id,
                            );
                          }}
                        />
                      </div>
                    </div>

                    {renderGoalEditAndDeleteControls(g)}

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyGoalId === g.id || isTempId(g.id)}
                        onClick={() => void handleGoalNext(g)}
                        className="min-h-[34px] text-xs px-2.5 py-1 rounded-lg font-medium flex items-center gap-1 disabled:opacity-40"
                        style={{
                          background: 'var(--accent-soft)',
                          color: 'var(--accent-text)',
                        }}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>
                          {busyGoalId === g.id ? 'جاري الاقتراح...' : 'اقترح الخطوة التالية'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={isTempId(g.id)}
                        onClick={() => {
                          if (openRecurringGoalId === g.id) {
                            setOpenRecurringGoalId(null);
                          } else {
                            setOpenRecurringGoalId(g.id);
                            setRecurringTitle('');
                            setRecurringCadence(RecurrenceCadence.DAILY);
                          }
                        }}
                        className="min-h-[34px] text-xs px-2.5 py-1 rounded-lg hover:bg-[var(--bg-card-hover)] text-[var(--text-secondary)] font-medium"
                      >
                        + خطوة متكررة
                      </button>
                    </div>

                    {g.recurringSteps.length > 0 ? (
                      <div className="pt-2 border-t border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
                        {g.recurringSteps.map((step) => (
                          <div
                            key={step.id}
                            className="flex items-center justify-between gap-2 text-xs py-1.5"
                          >
                            <div className="min-w-0 flex items-center gap-1.5">
                              <span style={{ color: 'var(--accent-text)' }}>↻</span>
                              <span
                                className={`truncate ${
                                  step.isActive
                                    ? 'text-[var(--text-primary)]'
                                    : 'text-[var(--text-muted)] line-through'
                                }`}
                              >
                                {step.title}
                              </span>
                              <span className="shrink-0 text-xs text-[var(--text-muted)]">
                                • {step.cadence === RecurrenceCadence.WEEKDAYS
                                  ? workweekDaysLabel
                                  : 'يومياً'}
                              </span>
                              {step.completedToday ? (
                                <span
                                  className="shrink-0 text-xs px-1.5 py-0.5 rounded-full"
                                  style={{ background: 'var(--win-soft)', color: 'var(--win-text)' }}
                                >
                                  أُنجزت ✓
                                </span>
                              ) : null}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={busyRecurringId === step.id || isTempId(step.id)}
                                onClick={async () => {
                                  setBusyRecurringId(step.id);
                                  try {
                                    await onToggleRecurringStep(g.id, step.id, !step.isActive);
                                  } finally {
                                    setBusyRecurringId(null);
                                  }
                                }}
                                className="min-h-[34px] text-xs px-2 py-1 rounded-lg hover:bg-[var(--bg-card-hover)] text-[var(--text-secondary)] disabled:opacity-40"
                              >
                                {step.isActive ? 'إيقاف' : 'استئناف'}
                              </button>
                              <button
                                type="button"
                                aria-label="حذف الخطوة اليومية"
                                disabled={busyRecurringId === step.id || isTempId(step.id)}
                                onClick={async () => {
                                  setBusyRecurringId(step.id);
                                  try {
                                    await onDeleteRecurringStep(g.id, step.id);
                                  } finally {
                                    setBusyRecurringId(null);
                                  }
                                }}
                                className="min-h-[34px] min-w-[34px] flex items-center justify-center text-xs px-1.5 py-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-soft)]"
                              >
                                ✕
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {openRecurringGoalId === g.id ? (
                      <form
                        onSubmit={(e) => handleCreateRecurringSubmit(e, g.id)}
                        className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-1.5"
                      >
                        <input
                          type="text"
                          aria-label="عنوان الخطوة المتكررة"
                          value={recurringTitle}
                          onChange={(e) => setRecurringTitle(e.target.value)}
                          placeholder="خطوة يومية (مثلاً: مراجعة ٢٠ د)"
                          className="flex-1 min-w-[130px] surface-input rounded-lg px-2.5 py-1.5 text-xs"
                        />
                        <select
                          aria-label="تكرار الخطوة"
                          value={recurringCadence}
                          onChange={(e) =>
                            setRecurringCadence(e.target.value as RecurrenceCadence)
                          }
                          className="surface-input rounded-lg px-2 py-1.5 text-xs"
                        >
                          <option value={RecurrenceCadence.DAILY}>يومياً</option>
                          <option value={RecurrenceCadence.WEEKDAYS}>
                            أيام العمل ({workweekDaysLabel})
                          </option>
                        </select>
                        <button
                          type="submit"
                          disabled={busyRecurringId === g.id || !recurringTitle.trim()}
                          className="min-h-[34px] text-xs px-2.5 py-1.5 rounded-lg cta-tonal font-medium disabled:opacity-50"
                        >
                          حفظ
                        </button>
                      </form>
                    ) : null}
                  </div>
                ))}
              </div>
            )}

            {board.goals.paused.length > 0 ? (
              <div className="pt-2 space-y-1">
                <div className="text-xs text-[var(--text-muted)]">
                  على الرف بهدوء:
                </div>
                <div className="divide-y divide-[var(--border-subtle)]">
                  {board.goals.paused.map((pg) => (
                    <div
                      key={pg.id}
                      className="flex flex-col gap-1.5 py-2 px-2 rounded-xl hover:bg-[var(--bg-card)] transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-[var(--text-secondary)] truncate">
                          {pg.title}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {board.goals.spotlight.length < board.spotlightGoalsCapMax ? (
                            <button
                              type="button"
                              disabled={isTempId(pg.id)}
                              onClick={() => void onSwapGoalToSpotlight(pg.id)}
                              className="min-h-[34px] px-2 text-xs hover:underline disabled:opacity-40"
                              style={{ color: 'var(--accent-text)' }}
                            >
                              تفعيل
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isTempId(pg.id)}
                              onClick={() =>
                                setSwapTargetForGoal((prev) => (prev === pg.id ? null : pg.id))
                              }
                              className="min-h-[34px] px-2 text-xs hover:underline disabled:opacity-40"
                              style={{ color: 'var(--accent-text)' }}
                            >
                              تبديل
                            </button>
                          )}
                          <ItemActionsMenu
                            ariaLabel="خيارات الهدف"
                            disabled={isTempId(pg.id)}
                            onEdit={() => startEditingGoal(pg)}
                            onDelete={() => {
                              setEditingGoalId(null);
                              setConfirmDeleteGoalId((prev) =>
                                prev === pg.id ? null : pg.id,
                              );
                            }}
                          />
                        </div>
                      </div>
                      {renderGoalEditAndDeleteControls(pg)}
                      {swapTargetForGoal === pg.id ? (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {board.goals.spotlight.map((sg) => (
                            <button
                              key={sg.id}
                              type="button"
                              onClick={() => {
                                setSwapTargetForGoal(null);
                                void onSwapGoalToSpotlight(pg.id, sg.id);
                              }}
                              className="min-h-[32px] text-xs px-2 py-1 rounded surface-input text-[var(--text-primary)]"
                            >
                              مكان: {sg.title}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {/* Later Queue (Actionable Backlog) */}
          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setLaterOpen((v) => !v)}
                className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]"
              >
                <span>لاحقاً ({board.later.length})</span>
                {laterOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
              {laterOpen && board.later.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setLaterLowEnergyOnly((v) => !v)}
                  className="min-h-[32px] text-xs px-2.5 py-1 rounded-lg border smooth-t"
                  style={{
                    background: laterLowEnergyOnly ? 'var(--win-soft)' : 'transparent',
                    borderColor: laterLowEnergyOnly
                      ? 'var(--win-border)'
                      : 'var(--border-subtle)',
                    color: laterLowEnergyOnly ? 'var(--win-text)' : 'var(--text-muted)',
                  }}
                >
                  مهام خفيفة فقط
                </button>
              ) : null}
            </div>

            {laterOpen ? (
              visibleLater.length === 0 ? (
                <div className="panel-in py-3 text-center text-xs text-[var(--text-muted)]">
                  {laterLowEnergyOnly
                    ? 'لا توجد مهام خفيفة في «لاحقاً».'
                    : 'قائمة لاحقاً فارغة. المهام الإضافية تُحفظ هنا.'}
                </div>
              ) : (
                <div className="panel-in divide-y divide-[var(--border-subtle)]">
                  {visibleLater.map((task) => (
                    <div
                      key={task.id}
                      className="py-2.5 px-2 rounded-xl hover:bg-[var(--bg-card)] transition-colors space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm text-[var(--text-primary)] truncate flex items-center gap-1.5">
                            <span className="truncate">{task.title}</span>
                          </div>
                          <div className="text-xs text-[var(--text-muted)]">
                            {task.goalTitle ? `${task.goalTitle} • ` : ''}
                            {task.estimatedMinutes} د • {ENERGY_BADGE[task.energyCost]}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {board.focusCapCount < board.focusCapMax ? (
                            <button
                              type="button"
                              disabled={isTempId(task.id)}
                              onClick={() => void onPullLaterToToday(task)}
                              className="min-h-[36px] text-xs px-2.5 py-1.5 rounded-lg surface-input text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40"
                            >
                              اسحب لليوم
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isTempId(task.id)}
                              onClick={() =>
                                setSwapTargetForTask((prev) =>
                                  prev === task.id ? null : task.id,
                                )
                              }
                              className="min-h-[36px] text-xs px-2.5 py-1.5 rounded-lg surface-input disabled:opacity-40"
                              style={{ color: 'var(--accent-text)' }}
                            >
                              بدّل
                            </button>
                          )}
                          <ItemActionsMenu
                            ariaLabel="خيارات المهمة"
                            disabled={isTempId(task.id)}
                            onEdit={() => startEditingTask(task)}
                            onDelete={() => {
                              setEditingTaskId(null);
                              setConfirmDeleteTaskId((prev) =>
                                prev === task.id ? null : task.id,
                              );
                            }}
                          />
                        </div>
                      </div>
                      {renderTaskInlineControls(task)}
                      {swapTargetForTask === task.id ? (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {[board.nowTask, ...board.todayQueue]
                            .filter((x): x is TaskDto => Boolean(x))
                            .map((activeItem) => (
                              <button
                                key={activeItem.id}
                                type="button"
                                onClick={() => {
                                  setSwapTargetForTask(null);
                                  void onPullLaterToToday(task, activeItem.id);
                                }}
                                className="min-h-[32px] text-xs px-2 py-1 rounded surface-input text-[var(--text-primary)]"
                              >
                                مكان: {activeItem.title}
                              </button>
                            ))}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )
            ) : null}
          </div>
        </div>
      ) : (
        /* SPACE 3: Zero-Folder Memory Vault (Notes, Ideas, Links, Distractions & Brain Dumps) */
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="ابحث داخل الذاكرة والتفريغات"
                value={vaultSearch}
                onChange={(e) => setVaultSearch(e.target.value)}
                placeholder="ابحث داخل الذاكرة والتفريغات..."
                className="w-full surface-input rounded-xl ps-8 pe-3 py-2 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={() => setNewNoteOpen((v) => !v)}
              className="min-h-[36px] px-3 py-1.5 rounded-xl cta-tonal text-xs font-bold shrink-0 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>مذكرة</span>
            </button>
          </div>

          {newNoteOpen ? (
            <form
              onSubmit={async (e: FormEvent) => {
                e.preventDefault();
                if (!noteTitle.trim() && !noteBody.trim() && !noteUrl.trim()) return;
                setNoteBusy(true);
                try {
                  await onParkNote({
                    title: noteTitle.trim(),
                    body: noteBody.trim() || null,
                    url: noteUrl.trim() || null,
                    goalId: noteGoalId || null,
                  });
                  setNoteTitle('');
                  setNoteBody('');
                  setNoteUrl('');
                  setNoteGoalId('');
                  setNewNoteOpen(false);
                } finally {
                  setNoteBusy(false);
                }
              }}
              className="panel-in p-3 rounded-2xl surface-card space-y-2"
            >
              <input
                type="text"
                aria-label="عنوان الفكرة أو المذكرة"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="عنوان الفكرة أو المذكرة..."
                className="w-full surface-input rounded-xl px-3 py-1.5 text-xs"
              />
              <textarea
                rows={2}
                aria-label="تفاصيل المذكرة الجديدة"
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="تفاصيل، ملخص، أو سياق إضافي (اختياري)..."
                className="w-full surface-input rounded-xl px-3 py-1.5 text-xs resize-none"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <input
                  type="url"
                  aria-label="رابط اختياري"
                  dir="ltr"
                  value={noteUrl}
                  onChange={(e) => setNoteUrl(e.target.value)}
                  placeholder="https://... (رابط اختياري)"
                  className="surface-input rounded-xl px-3 py-1.5 text-xs"
                />
                <select
                  aria-label="ربط بهدف"
                  value={noteGoalId}
                  onChange={(e) => setNoteGoalId(e.target.value)}
                  className="surface-input rounded-xl px-2.5 py-1.5 text-xs"
                >
                  <option value="">ربط بهدف (اختياري)</option>
                  {allGoals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setNewNoteOpen(false)}
                  className="px-3 py-1.5 rounded-xl surface-card text-xs text-[var(--text-secondary)]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={
                    noteBusy ||
                    (!noteTitle.trim() && !noteBody.trim() && !noteUrl.trim())
                  }
                  className="px-3.5 py-1.5 rounded-xl cta-primary text-xs font-bold disabled:opacity-45"
                >
                  {noteBusy ? '...' : 'حفظ في الذاكرة'}
                </button>
              </div>
            </form>
          ) : null}

          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
            {(
              [
                ['ALL', 'الكل'],
                [MemoryNoteKind.NOTE, 'مذكرات'],
                [MemoryNoteKind.IDEA, 'أفكار'],
                [MemoryNoteKind.LINK, 'روابط'],
                [MemoryNoteKind.DISTRACTION, 'تشتّت'],
                ['DUMPS', `تفريغات (${board.recentDumps.length})`],
              ] as const
            ).map(([key, label]) => {
              const active = vaultFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setVaultFilter(key)}
                  className="shrink-0 min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium border smooth-t"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'var(--bg-card)',
                    borderColor: active ? 'var(--accent-border)' : 'var(--border-subtle)',
                    color: active ? 'var(--accent-text)' : 'var(--text-muted)',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {vaultFilter === 'DUMPS' ? (
            filteredDumps.length === 0 ? (
              <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                لا توجد تفريغات سابقة مطابقة.
              </div>
            ) : (
              <div className="space-y-2">
                {filteredDumps.map((dump) => (
                  <div
                    key={dump.id}
                    className="p-3 rounded-2xl surface-card space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                      <span>{dump.summary}</span>
                      <span>
                        {new Date(dump.createdAt).toLocaleDateString('ar-EG', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                    <p className="text-[var(--text-primary)] whitespace-pre-line leading-relaxed">
                      {dump.rawText}
                    </p>
                  </div>
                ))}
              </div>
            )
          ) : filteredNotes.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--text-muted)]">
              خزنة الذاكرة فارغة. الأفكار والروابط تُحفظ هنا مباشرة.
            </div>
          ) : (
            <div className="space-y-2">{filteredNotes.map(renderNoteCard)}</div>
          )}
        </div>
      )}
    </aside>
  );
}
