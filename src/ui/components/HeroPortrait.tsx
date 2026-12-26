import type { CSSProperties } from 'react';
import { BOOK_ICON, PORTRAIT_BG, PORTRAIT_POS } from './art';
import party from '../../engine/party';
import { GameIcon } from './GameIcon';

export interface HeroPortraitProps {
  heroId: number;
  name?: string;
  nameOutside?: boolean;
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
  nameOutside = false,
  frameRank = 'n',
  size = 'full',
  dead = false,
  ultBookId = null,
  queueOrder,
  comboTag = null,
  className = ''
}: HeroPortraitProps) {
  const id = party[heroId].discipleId;
  const pos = PORTRAIT_POS[id];
  const bg = PORTRAIT_BG[id] ?? '#E4DED0';
  const style: CSSProperties = {
    '--tone': bg,
    '--slot': size === 'full' ? '100%' : `${size}px`
  } as CSSProperties;

  return (
    <span className={`portrait-box ${className}`.trim()} style={{ width: size === 'full' ? '100%' : `${size}px` }}>
      <span className={`frame ${frameRank}`} style={style}>
        {id === 5 ? (
          <img className="face" src="./assets/sprites/doyun-face.png" alt="" style={{ backgroundImage: 'none' }} />
        ) : (
          <span className="face" style={{ backgroundPosition: `${pos[0]} ${pos[1]}` }} />
        )}
        {name && !nameOutside && <span className="hero-nm">{name}</span>}
        {dead && <span className="hero-dead-tag">불능</span>}
      </span>
      {ultBookId && !dead && (
        <span className="ult-mini-ico" aria-hidden="true">
          <GameIcon name={BOOK_ICON[ultBookId] ?? 'scroll'} size={14} />
        </span>
      )}
      {queueOrder !== undefined && queueOrder > 0 && <span className="q-badge num">{queueOrder}</span>}
      {comboTag && <span className="combo-pip">{comboTag}</span>}
    </span>
  );
}
