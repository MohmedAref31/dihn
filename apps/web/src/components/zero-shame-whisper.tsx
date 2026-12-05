'use client';

import { TaskBucket, TaskDto } from '@adhd-sec-brain/shared';

interface Props {
  staleTasks: TaskDto[];
  onKeepToday: (taskId: string) => Promise<void>;
  onMoveLater: (taskId: string) => Promise<void>;
  onLetGo: (task: TaskDto) => Promise<void>;
}

export function ZeroShameWhisper({
  staleTasks,
  onKeepToday,
  onMoveLater,
  onLetGo,
}: Props) {
  if (staleTasks.length === 0) return null;

  const first = staleTasks[0];

  return (
    <div className="rounded-2xl px-4 py-3 bg-white/[0.02] border border-white/[0.05] flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="text-[#A89EA3]">
        <span>من يوم سابق (بلا أي لوم): </span>
        <span className="text-[#EFE9EC] font-semibold">{first.title}</span>
        {staleTasks.length > 1 ? (
          <span className="text-[#7E7479] ms-1">
            (+{staleTasks.length - 1} أخرى)
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onKeepToday(first.id)}
          className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[#EFE9EC]"
        >
          تثبيت لليوم
        </button>
        <button
          type="button"
          onClick={() => onMoveLater(first.id)}
          className="px-2.5 py-1 rounded-lg hover:bg-white/[0.06] text-[#B8AEB3]"
        >
          لاحقاً
        </button>
        <button
          type="button"
          onClick={() => onLetGo(first)}
          className="px-2.5 py-1 rounded-lg hover:bg-white/[0.06] text-[#847A7F]"
        >
          اتركها
        </button>
      </div>
    </div>
  );
}
