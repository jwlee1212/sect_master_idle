import type { CSSProperties } from 'react';

export interface GameIconProps {
  name: string;
  size?: number;
  className?: string;
  alt?: string;
}

export function GameIcon({ name, size = 20, className = '', alt = '' }: GameIconProps) {
  const src = name.includes('/') ? `./assets/ui/${name}.png` : `./assets/ui/icons/${name}.png`;
  return (
    <img
      className={`ico ${className}`.trim()}
      src={src}
      alt={alt}
      style={{ '--size': `${size}px` } as CSSProperties}
      draggable={false}
    />
  );
}
