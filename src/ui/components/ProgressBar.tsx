import type { CSSProperties } from 'react';

export type ProgressTone = 'hp' | 'mp' | 'stage' | 'xp' | 'boss' | 'debt';

export interface ProgressBarProps {
  value: number;
  max?: number;
  tone?: ProgressTone;
  height?: number;
  className?: string;
}

export function ProgressBar({ value, max = 100, tone = 'hp', height = 8, className = '' }: ProgressBarProps) {
  const pct = Math.max(0, Math.min(100, max > 0 ? (value / max) * 100 : 0));
  return (
    <div
      className={`pbar pbar--${tone} ${className}`.trim()}
      style={{ '--bar-h': `${height}px` } as CSSProperties}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className="pbar__fill" style={{ width: `${pct}%` }} />
    </div>
  );
}
