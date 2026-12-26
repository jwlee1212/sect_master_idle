import { useEffect, useRef, useState } from 'react';
import { GameIcon } from './GameIcon';
import { formatAmount } from '../utils/format';

export interface ResourceChipProps {
  icon: string;
  value: number;
  label: string;
  variant?: 'default' | 'ticket';
  onClick?: () => void;
}

export function ResourceChip({ icon, value, label, variant = 'default', onClick }: ResourceChipProps) {
  const [display, setDisplay] = useState(value);
  const [pop, setPop] = useState(false);
  const prevRef = useRef(value);

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = value;
    if (prev === value) return;
    if (value > prev) {
      setPop(true);
    }
    const start = performance.now();
    const duration = 300;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) * (1 - t);
      setDisplay(Math.round(prev + (value - prev) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
      else setPop(false);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  const cls = `res-chip num ${variant === 'ticket' ? 'res-chip--ticket' : ''} ${pop ? 'res-chip--pop' : ''}`.trim();

  if (onClick) {
    return (
      <button type="button" className={cls} aria-label={`${label} ${value}`} onClick={onClick}>
        <GameIcon name={icon} size={16} />
        <span>{formatAmount(display)}</span>
      </button>
    );
  }

  return (
    <span className={cls} aria-label={`${label} ${value}`}>
      <GameIcon name={icon} size={16} />
      <span>{formatAmount(display)}</span>
    </span>
  );
}
