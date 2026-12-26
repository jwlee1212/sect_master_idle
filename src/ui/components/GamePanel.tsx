import type { HTMLAttributes, ReactNode } from 'react';

export type GamePanelTone = 'hanji' | 'wood' | 'jade' | 'scroll';

export interface GamePanelProps extends HTMLAttributes<HTMLDivElement> {
  tone?: GamePanelTone;
  children: ReactNode;
}

export function GamePanel({ tone = 'hanji', className = '', children, ...rest }: GamePanelProps) {
  return (
    <div className={`gpanel gpanel--${tone} ${className}`.trim()} {...rest}>
      {children}
    </div>
  );
}
