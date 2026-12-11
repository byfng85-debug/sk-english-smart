import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export type NavItemStatus = 'idle' | 'done' | 'warn' | 'bad';

interface CardNavigatorStripProps {
  total: number;
  currentIndex: number;
  statuses?: NavItemStatus[];
  onSelect: (index: number) => void;
  labelPrefix?: string;
}

export function CardNavigatorStrip({
  total,
  currentIndex,
  statuses,
  onSelect,
  labelPrefix = '문항',
}: CardNavigatorStripProps) {
  const activeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeBtnRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'center',
    });
  }, [currentIndex]);

  if (total <= 1) return null;

  return (
    <div className="shrink-0 flex items-center gap-1">
      <button
        type="button"
        onClick={() => onSelect(Math.max(0, currentIndex - 1))}
        disabled={currentIndex <= 0}
        aria-label={`이전 ${labelPrefix}`}
        className="w-6 h-6 rounded-md border flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-30 disabled:cursor-default transition-colors"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-secondary)',
        }}
      >
        <ChevronLeft className="w-3.5 h-3.5" />
      </button>

      <div className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
        {Array.from({ length: total }, (_, i) => {
          const isActive = i === currentIndex;
          const status = statuses?.[i] ?? 'idle';

          let bg = 'var(--bg-subtle)';
          let color = 'var(--text-secondary)';
          let border = 'var(--border-hairline)';

          if (isActive) {
            bg = 'var(--brand-navy)';
            color = '#ffffff';
            border = 'var(--brand-navy)';
          } else if (status === 'done') {
            bg = 'var(--brand-teal-soft)';
            color = 'var(--brand-teal)';
            border = 'rgba(15, 118, 110, 0.3)';
          } else if (status === 'warn') {
            bg = 'var(--brand-amber-soft)';
            color = 'var(--brand-amber)';
            border = 'rgba(180, 83, 9, 0.3)';
          } else if (status === 'bad') {
            bg = 'var(--brand-crimson-soft)';
            color = 'var(--brand-crimson)';
            border = 'rgba(190, 18, 60, 0.3)';
          }

          return (
            <button
              key={i}
              ref={isActive ? activeBtnRef : null}
              type="button"
              onClick={() => onSelect(i)}
              aria-label={`${labelPrefix} ${i + 1}`}
              aria-current={isActive ? 'step' : undefined}
              className="min-w-[26px] h-6 px-1.5 rounded-md text-[11px] font-mono-num font-bold border shrink-0 cursor-pointer transition-all active:scale-95"
              style={{ backgroundColor: bg, color, borderColor: border }}
            >
              {i + 1}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => onSelect(Math.min(total - 1, currentIndex + 1))}
        disabled={currentIndex >= total - 1}
        aria-label={`다음 ${labelPrefix}`}
        className="w-6 h-6 rounded-md border flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-30 disabled:cursor-default transition-colors"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-secondary)',
        }}
      >
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
