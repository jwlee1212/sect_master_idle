import { useGameStore } from '../../store/gameStore';
import { soundManager } from '../../audio/soundManager';
import { useState } from 'react';
const compact = new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 });
const amount = (v: number) => (v < 100000 ? v.toLocaleString() : compact.format(v));
export function ResourceBar({ open }: { open: () => void }) {
  const store = useGameStore();
  const [muted, setMuted] = useState(soundManager.isMuted());
  return (
    <header className="panel wallet top-hud">
      <button type="button" className="sect-trigger" onClick={open}>
        <img
          className="ico"
          src="./assets/ui/icons/sect.png"
          alt=""
          style={{ '--size': '22px' } as React.CSSProperties}
        />
        <span>청운문</span>
        <small>{store.realm === 0 ? '삼류' : '이류'}</small>
      </button>

      <div className="res-strip">
        <span className="res-item num">
          <img className="ico" src="./assets/ui/icons/coin.png" alt="" />
          {amount(store.resources.silver)}
        </span>
        <span className="res-item num">
          <img className="ico" src="./assets/ui/icons/leaf.png" alt="" />
          {amount(store.resources.xp)}
        </span>
      </div>

      <button
        type="button"
        className="mute-btn"
        aria-label="음소거 전환"
        onClick={() => {
          const next = !muted;
          setMuted(next);
          soundManager.setMuted(next);
        }}
      >
        {muted ? '음소거' : '소리'}
      </button>
    </header>
  );
}
