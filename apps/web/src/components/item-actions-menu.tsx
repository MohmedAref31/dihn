'use client';

import { MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface Props {
  onEdit: () => void;
  onDelete: () => void;
  editLabel?: string;
  deleteLabel?: string;
  ariaLabel?: string;
}

export function ItemActionsMenu({
  onEdit,
  onDelete,
  editLabel = 'تعديل',
  deleteLabel = 'حذف',
  ariaLabel = 'خيارات إضافية',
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
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={ariaLabel}
        title={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className={`p-1.5 rounded-lg smooth-t ${
          open
            ? 'bg-white/[0.1] text-[#FAF6F8]'
            : 'text-[#9E9398] hover:text-white hover:bg-white/[0.06]'
        }`}
      >
        <MoreVertical className="w-3.5 h-3.5" />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute end-0 top-full mt-1 z-30 min-w-[128px] rounded-xl bg-[#1E181C] border border-white/12 shadow-2xl p-1 space-y-0.5"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onEdit();
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-[#EFE9EC] hover:bg-white/[0.08] smooth-t text-start"
          >
            <Pencil className="w-3.5 h-3.5 text-[#C2B8BD]" />
            <span>{editLabel}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onDelete();
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-[#D8CFD3] hover:bg-[#E12D48]/15 hover:text-[#FDA4AF] smooth-t text-start"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{deleteLabel}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
