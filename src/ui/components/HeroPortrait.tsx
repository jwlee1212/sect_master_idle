import type { CSSProperties } from 'react';
import { BOOK_ICON, PORTRAIT_BG, PORTRAIT_POS } from './art';
import { GameIcon } from './GameIcon';

export interface HeroPortraitProps {
  heroId: number;
  name?: string;
  frameRank?: 'n' | 'r' | 'sr' | 'ssr' | 'ur';
  size?: number | 'full';
  dead?: boolean;
  ultBookId?: string | null;
  queueOrder?: number;
  comboTag?: string | null;
  className?: string;
}

export function HeroPortrait({
  heroId,
  name,
  frameRank = 'n',
  size = 'full',
  dead = false,
  ultBookId = null,
  queueOrder,
  comboTag = null,
  className = ''
}: HeroPortraitProps) {
  const pos = PORTRAIT_POS[heroId] ?? PORTRAIT_POS[0];
  const bg = PORTRAIT_BG[heroId] ?? '#E4DED0';
  const style: CSSProperties = {
    '--tone': bg,
    '--slot': size === 'full' ? '100%' : `${size}px`
  } as CSSProperties;

  return (
    <span className={`frame ${frameRank} ${className}`.trim()} style={style}>
      <span className="face" style={{ backgroundPosition: `${pos[0]} ${pos[1]}` }} />
      {ultBookId && !dead && (
        <span className="ult-mini-ico" aria-hidden="true">
          <GameIcon name={BOOK_ICON[ultBookId] ?? 'scroll'} size={12} />
        </span>
      )}
      {name && <span className="hero-nm">{name}</span>}
      {dead && <span className="hero-dead-tag">불능</span>}
      {queueOrder !== undefined && queueOrder > 0 && <span className="q-badge num">{queueOrder}</span>}
      {comboTag && <span className="combo-pip">{comboTag}</span>}
    </span>
  );
}
