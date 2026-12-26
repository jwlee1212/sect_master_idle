import type { CSSProperties } from 'react';

export interface GameIconProps {
  name: string;
  size?: number;
  className?: string;
  alt?: string;
}

export function GameIcon({ name, size = 20, className = '', alt = '' }: GameIconProps) {
  return (
    <img
      className={`ico ${className}`.trim()}
      src={`./assets/ui/icons/${name}.png`}
      alt={alt}
      style={{ '--size': `${size}px` } as CSSProperties}
      draggable={false}
    />
  );
}
