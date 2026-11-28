'use client';

import * as React from 'react';
import { Timer } from 'lucide-react';
import { cn, getDeadlineCountdown } from '@/lib/utils';

interface DeadlineCountdownProps {
  deadline?: string | null;
  isSubmitted?: boolean;
  className?: string;
}

export function DeadlineCountdown({
  deadline,
  isSubmitted = false,
  className,
}: DeadlineCountdownProps) {
  const [nowMs, setNowMs] = React.useState<number | null>(null);

  React.useEffect(() => {
    setNowMs(Date.now());
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => clearInterval(interval);
  }, []);

  if (!deadline || nowMs === null) return null;

  const { label, urgency } = getDeadlineCountdown(deadline, nowMs);
  if (urgency === 'none') return null;

  const tone =
    isSubmitted && urgency === 'overdue'
      ? 'bg-slate-100 text-slate-600 border-slate-200'
      : urgency === 'overdue'
        ? 'bg-rose-50 text-rose-700 border-rose-200'
        : urgency === 'soon'
          ? 'bg-amber-50 text-amber-700 border-amber-200'
          : 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium',
        tone,
        className
      )}
    >
      <Timer className="h-3 w-3" />
      {label}
    </span>
  );
}
