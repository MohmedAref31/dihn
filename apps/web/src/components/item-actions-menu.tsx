'use client';

import { MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface Props {
  onEdit: () => void;
  onDelete: () => void;
  editLabel?: string;
  deleteLabel?: string;
  ariaLabel?: string;
  disabled?: boolean;
}

export function ItemActionsMenu({
  onEdit,
  onDelete,
  editLabel = 'تعديل',
  deleteLabel = 'حذف',
  ariaLabel = 'خيارات إضافية',
  disabled = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleMouseDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={ariaLabel}
        title={ariaLabel}
        onClick={() => {
          if (disabled) return;
          setOpen((prev) => !prev);
        }}
        className={`min-h-[36px] min-w-[36px] flex items-center justify-center p-1.5 rounded-lg smooth-t disabled:opacity-40 disabled:cursor-not-allowed ${
          open
            ? 'surface-card text-[var(--text-primary)]'
            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)]'
        }`}
      >
        <MoreVertical className="w-3.5 h-3.5" />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute end-0 top-full mt-1 z-30 min-w-[128px] rounded-xl surface-panel shadow-2xl p-1 space-y-0.5"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onEdit();
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-[var(--text-primary)] hover:bg-[var(--bg-card-hover)] smooth-t text-start"
          >
            <Pencil className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span>{editLabel}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onDelete();
            }}
            className="w-full min-h-[36px] flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-text)] smooth-t text-start"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{deleteLabel}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
