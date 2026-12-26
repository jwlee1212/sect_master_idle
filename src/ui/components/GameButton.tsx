import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { NotificationBadge } from './NotificationBadge';

export type GameButtonVariant = 'gold' | 'jade' | 'vermilion' | 'paper' | 'wooden' | 'special';
export type GameButtonSize = 'sm' | 'md' | 'lg';

export interface GameButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: GameButtonVariant;
  size?: GameButtonSize;
  block?: boolean;
  selected?: boolean;
  recommended?: boolean;
  notify?: boolean | number;
  children: ReactNode;
}

export function GameButton({
  variant = 'jade',
  size = 'md',
  block = false,
  selected = false,
  recommended = false,
  notify = false,
  className = '',
  children,
  type = 'button',
  ...rest
}: GameButtonProps) {
  const classes = [
    'gbtn',
    `gbtn--${variant}`,
    size !== 'md' ? `gbtn--${size}` : '',
    block ? 'gbtn--block' : '',
    selected ? 'gbtn--selected' : '',
    recommended ? 'gbtn--recommended' : '',
    className
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button type={type} className={classes} {...rest}>
      {children}
      {typeof notify === 'number' && notify > 0 && <NotificationBadge count={notify} />}
      {notify === true && <NotificationBadge dot />}
    </button>
  );
}
