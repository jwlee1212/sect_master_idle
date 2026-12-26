import type { ReactNode } from 'react';
import { GamePanel } from './GamePanel';

export interface GameModalProps {
  open: boolean;
  onClose?: () => void;
  children: ReactNode;
}

export function GameModal({ open, onClose, children }: GameModalProps) {
  if (!open) return null;
  return (
    <div
      className="gmodal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <GamePanel tone="hanji" className="gmodal-card">
        {children}
      </GamePanel>
    </div>
  );
}
